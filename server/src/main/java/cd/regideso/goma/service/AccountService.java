package cd.regideso.goma.service;

import cd.regideso.goma.config.AppProperties;
import cd.regideso.goma.config.SecurityProperties;
import cd.regideso.goma.domain.Role;
import cd.regideso.goma.repo.SecurityRepo;
import cd.regideso.goma.repo.SecurityRepo.ResetRow;
import cd.regideso.goma.repo.SecurityRepo.SecurityUser;
import cd.regideso.goma.repo.UserRepo;
import cd.regideso.goma.security.Actor;
import cd.regideso.goma.security.AppUserPrincipal;
import cd.regideso.goma.security.PasswordPolicy;
import cd.regideso.goma.security.SecretBox;
import cd.regideso.goma.security.Totp;
import cd.regideso.goma.web.ApiException;
import cd.regideso.goma.web.Dto;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;

/**
 * Cycle de vie de la sécurité d'un compte : verrouillage après échecs, mot de
 * passe (changement, oubli, réinitialisation par l'administrateur), double
 * authentification TOTP.
 */
@Service
public class AccountService {

    private static final Logger log = LoggerFactory.getLogger(AccountService.class);

    private final SecurityRepo repo;
    private final UserRepo users;
    private final PasswordEncoder encoder;
    private final AuditService audit;
    private final MailService mail;
    private final SecurityProperties props;
    private final SecretBox box;
    private final AppProperties app;

    public AccountService(SecurityRepo repo, UserRepo users, PasswordEncoder encoder, AuditService audit,
                          MailService mail, SecurityProperties props, SecretBox box, AppProperties app) {
        this.repo = repo;
        this.users = users;
        this.encoder = encoder;
        this.audit = audit;
        this.mail = mail;
        this.props = props;
        this.box = box;
        this.app = app;
    }

    // --- Connexion --------------------------------------------------------

    /**
     * Refuse une tentative quand le compte est verrouillé ou que la limite est
     * atteinte. L'identifiant saisi peut être le nom d'utilisateur ou l'adresse
     * courriel : tentatives et verrouillage sont toujours comptés sous le nom
     * canonique du compte.
     */
    public void assertNotLocked(String login, String ip) {
        Optional<SecurityUser> found = repo.findByLogin(login);
        if (found.isEmpty()) {
            return;
        }
        SecurityUser user = found.get();
        String username = user.username();
        Instant now = Instant.now();

        if (user.locked()) {
            long minutes = Math.max(1, Duration.between(now, user.lockedUntil()).toMinutes() + 1);
            repo.recordAttempt(username, ip, false, "VERROUILLE");
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "auth.locked",
                    "Compte temporairement verrouillé. Réessayez dans " + minutes + " minute(s).");
        }

        int failures = repo.failuresSince(username, now.minus(Duration.ofMinutes(props.lockMinutes())));
        if (failures >= props.loginMaxAttempts()) {
            repo.lockUntil(user.id(), now.plus(Duration.ofMinutes(props.lockMinutes())));
            repo.recordAttempt(username, ip, false, "VERROUILLE");
            audit.log(systemActor(), "COMPTE_VERROUILLE", "app_user", user.id(),
                    user.username() + " — limite de tentatives atteinte");
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "auth.locked",
                    "Compte temporairement verrouillé. Réessayez dans " + props.lockMinutes() + " minute(s).");
        }
    }

    /** Enregistre un échec et verrouille le compte si la limite est atteinte. */
    public void recordFailure(String login, String ip, String reason) {
        Optional<SecurityUser> found = repo.findByLogin(login);
        String username = found.map(SecurityUser::username).orElse(login == null ? "" : login.trim());
        repo.recordAttempt(username, ip, false, reason);
        if (found.isEmpty()) {
            return;
        }
        SecurityUser user = found.get();
        Instant now = Instant.now();
        int failures = repo.failuresSince(username, now.minus(Duration.ofMinutes(props.lockMinutes())));
        Instant lockUntil = failures >= props.loginMaxAttempts()
                ? now.plus(Duration.ofMinutes(props.lockMinutes()))
                : null;
        repo.registerFailure(user.id(), lockUntil);
        if (lockUntil != null) {
            audit.log(systemActor(), "COMPTE_VERROUILLE", "app_user", user.id(),
                    user.username() + " — " + failures + " tentatives refusées");
        }
    }

    /** Deuxième facteur, vérifié avant toute ouverture de session. */
    public void verifySecondFactor(UUID userId, String code, String ip) {
        SecurityUser user = repo.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "auth.required", "Session expirée"));
        if (!user.totpEnabled()) {
            return;
        }
        if (code == null || code.isBlank()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "auth.totpRequired",
                    "Saisissez le code de votre application d'authentification");
        }
        String secret = box.decrypt(user.totpSecret());
        if (!Totp.verify(secret, code)) {
            recordFailure(user.username(), ip, "CODE_2FA");
            throw new ApiException(HttpStatus.UNAUTHORIZED, "auth.totpInvalid",
                    "Code de vérification incorrect");
        }
    }

    public void finishLogin(AppUserPrincipal principal, String ip, boolean mustChangePassword) {
        finishLogin(principal, ip, mustChangePassword, "CONNEXION", principal.username());
    }

    /** Session ouverte après un retour de Google réussi. */
    public void finishGoogleLogin(AppUserPrincipal principal, String ip, boolean mustChangePassword) {
        finishLogin(principal, ip, mustChangePassword, "CONNEXION_GOOGLE",
                principal.username() + " — compte Google");
    }

    private void finishLogin(AppUserPrincipal principal, String ip, boolean mustChangePassword,
                             String action, String detail) {
        repo.recordAttempt(principal.username(), ip, true, null);
        repo.unlock(principal.id());
        users.touchLogin(principal.id());
        audit.log(Actor.from(principal), action, "app_user", principal.id(), detail);
        if (mustChangePassword) {
            audit.log(Actor.from(principal), "MOT_DE_PASSE_TEMPORAIRE", "app_user", principal.id(),
                    "Changement de mot de passe requis");
        }
    }

    // --- Mot de passe -----------------------------------------------------

    @Transactional
    public void changePassword(UUID userId, String username, String passwordHash,
                               String currentPassword, String newPassword) {
        if (currentPassword == null || !encoder.matches(currentPassword, passwordHash)) {
            throw ApiException.badRequest("auth.badPassword", "Le mot de passe actuel est incorrect");
        }
        if (newPassword != null && encoder.matches(newPassword, passwordHash)) {
            throw ApiException.badRequest("user.passwordReused",
                    "Le nouveau mot de passe doit être différent de l'ancien");
        }
        PasswordPolicy.check(username, newPassword);
        repo.setPassword(userId, encoder.encode(newPassword), false);
        audit.log(new Actor(userId, username, Role.CAISSIER, null), "MOT_DE_PASSE_CHANGE", "app_user", userId,
                "Modification par l'intéressé");
    }

    /** Demande d'oubli : la réponse est toujours identique, pour ne rien révéler. */
    @Transactional
    public void requestReset(String login) {
        requestReset(login, false);
    }

    /**
     * @param accounting la demande vient de l'application comptable : le lien
     *                   du courriel doit y revenir, pas sur le site de
     *                   facturation.
     */
    @Transactional
    public void requestReset(String login, boolean accounting) {
        if (login == null || login.isBlank()) {
            return;
        }
        Optional<SecurityUser> found = repo.findByLogin(login.trim());
        if (found.isEmpty()) {
            return;
        }
        SecurityUser user = found.get();
        if (user.email() == null || user.email().isBlank()) {
            return;
        }

        String token = randomToken();
        String code = randomCode();
        repo.createReset(user.id(), sha256(token), sha256(code),
                Instant.now().plus(Duration.ofMinutes(props.resetTokenMinutes())));
        String link = accounting
                ? app.accountingUrl() + "/?token=" + token
                : app.publicUrl() + "/reinitialisation?token=" + token;

        try {
            mail.send(user.email(), "Réinitialisation de votre mot de passe — REGIDESO NK",
                    mail.passwordReset(user.fullName(), user.username(), link, code,
                            props.resetTokenMinutes()));
        } catch (ApiException ex) {
            log.warn("Réinitialisation demandée pour {} mais le courriel n'est pas parti : {}",
                    user.username(), ex.getCode());
        }
        audit.log(new Actor(user.id(), user.fullName(), Role.valueOf(user.role()), null),
                "REINITIALISATION_DEMANDEE", "app_user", user.id(), user.email());
    }

    @Transactional
    public void resetWithToken(String token, String newPassword) {
        if (token == null || token.isBlank()) {
            throw ApiException.badRequest("auth.resetInvalid", "Lien de réinitialisation invalide");
        }
        ResetRow row = repo.findReset(sha256(token.trim()))
                .orElseThrow(() -> ApiException.badRequest("auth.resetInvalid", "Lien de réinitialisation invalide"));
        if (row.usedAt() != null) {
            throw ApiException.badRequest("auth.resetUsed", "Ce lien a déjà été utilisé");
        }
        if (row.expiresAt().isBefore(Instant.now())) {
            throw ApiException.badRequest("auth.resetExpired", "Ce lien a expiré, demandez-en un nouveau");
        }
        SecurityUser user = repo.findById(row.userId())
                .orElseThrow(() -> ApiException.badRequest("auth.resetInvalid", "Lien de réinitialisation invalide"));

        PasswordPolicy.check(user.username(), newPassword);
        repo.setPassword(user.id(), encoder.encode(newPassword), false);
        repo.consumeReset(row.id());
        audit.log(new Actor(user.id(), user.fullName(), Role.valueOf(user.role()), null),
                "MOT_DE_PASSE_REINITIALISE", "app_user", user.id(), "Par lien reçu par courriel");
    }

    /**
     * Réinitialisation par le code à six chiffres du courriel : utile quand le
     * lien ne s'ouvre pas (téléphone, messagerie qui coupe les liens).
     * Cinq essais au maximum par demande.
     */
    @Transactional
    public void resetWithCode(String login, String code, String newPassword) {
        if (login == null || login.isBlank() || code == null || code.isBlank()) {
            throw ApiException.badRequest("auth.resetInvalid", "Code de réinitialisation invalide");
        }
        SecurityUser user = repo.findByLogin(login.trim())
                .orElseThrow(() -> ApiException.badRequest("auth.resetInvalid",
                        "Code de réinitialisation invalide"));
        ResetRow row = repo.findActiveReset(user.id())
                .orElseThrow(() -> ApiException.badRequest("auth.resetInvalid",
                        "Code de réinitialisation invalide"));
        if (row.expiresAt().isBefore(Instant.now())) {
            throw ApiException.badRequest("auth.resetExpired", "Ce code a expiré, demandez-en un nouveau");
        }
        if (row.codeHash() == null || row.attempts() >= 5) {
            repo.consumeReset(row.id());
            throw ApiException.badRequest("auth.resetUsed",
                    "Trop de tentatives : demandez un nouveau code");
        }

        String normalized = code.replaceAll("\\s", "");
        if (!sha256(normalized).equals(row.codeHash())) {
            repo.registerResetAttempt(row.id());
            if (row.attempts() + 1 >= 5) {
                repo.consumeReset(row.id());
            }
            throw ApiException.badRequest("auth.resetCodeInvalid", "Code de réinitialisation incorrect");
        }

        PasswordPolicy.check(user.username(), newPassword);
        repo.setPassword(user.id(), encoder.encode(newPassword), false);
        repo.consumeReset(row.id());
        audit.log(new Actor(user.id(), user.fullName(), Role.valueOf(user.role()), null),
                "MOT_DE_PASSE_REINITIALISE", "app_user", user.id(), "Par code reçu par courriel");
    }

    // --- Double authentification -----------------------------------------

    @Transactional
    public Dto.TotpSetup startTotp(UUID userId, String username) {
        String secret = Totp.newSecret();
        repo.storePendingTotp(userId, box.encrypt(secret));
        return new Dto.TotpSetup(secret, Totp.provisioningUri("REGIDESO NK", username, secret));
    }

    @Transactional
    public void enableTotp(UUID userId, String username, String code) {
        SecurityUser user = repo.findById(userId)
                .orElseThrow(() -> ApiException.notFound("user.notFound"));
        String secret = box.decrypt(user.totpSecret());
        if (secret == null || secret.isBlank()) {
            throw ApiException.badRequest("auth.totpNotStarted", "Commencez par générer un secret");
        }
        if (!Totp.verify(secret, code)) {
            throw ApiException.badRequest("auth.totpInvalid", "Code de vérification incorrect");
        }
        repo.confirmTotp(userId);
        audit.log(new Actor(userId, username, user.role() == null ? Role.CAISSIER : Role.valueOf(user.role()), null),
                "DOUBLE_AUTH_ACTIVEE", "app_user", userId, "Application d'authentification");
    }

    @Transactional
    public void disableTotp(UUID userId, String username, String password, String passwordHash) {
        if (password == null || !encoder.matches(password, passwordHash)) {
            throw ApiException.badRequest("auth.badPassword", "Mot de passe incorrect");
        }
        repo.clearTotp(userId);
        audit.log(new Actor(userId, username, Role.CAISSIER, null), "DOUBLE_AUTH_DESACTIVEE", "app_user", userId,
                "Désactivation par l'intéressé");
    }

    // --- Outils -----------------------------------------------------------

    public SecurityUser requireUser(UUID id) {
        return repo.findById(id).orElseThrow(() -> ApiException.notFound("user.notFound"));
    }

    private Actor systemActor() {
        return Actor.system();
    }

    private String randomToken() {
        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    /** Code à six chiffres, zéros de tête compris. */
    private String randomCode() {
        return String.format("%06d", new SecureRandom().nextInt(1_000_000));
    }

    private String sha256(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) {
            throw new IllegalStateException("Empreinte SHA-256 indisponible", ex);
        }
    }

    public static String temporaryPassword() {
        String alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        SecureRandom random = new SecureRandom();
        StringBuilder body = new StringBuilder();
        for (int i = 0; i < 10; i++) {
            body.append(alphabet.charAt(random.nextInt(alphabet.length())));
        }
        return "Rg7-" + body;
    }
}
