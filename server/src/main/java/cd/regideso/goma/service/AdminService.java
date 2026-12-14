package cd.regideso.goma.service;

import cd.regideso.goma.config.AppProperties;
import cd.regideso.goma.config.SecurityProperties;
import cd.regideso.goma.domain.Role;
import cd.regideso.goma.repo.AuditRepo;
import cd.regideso.goma.repo.SecurityRepo;
import cd.regideso.goma.repo.SiteRepo;
import cd.regideso.goma.repo.TariffRepo;
import cd.regideso.goma.repo.UserRepo;
import cd.regideso.goma.security.Actor;
import cd.regideso.goma.security.PasswordPolicy;
import cd.regideso.goma.web.ApiException;
import cd.regideso.goma.web.Dto;
import cd.regideso.goma.web.Dto.AuditPage;
import cd.regideso.goma.web.Dto.AuditView;
import cd.regideso.goma.web.Dto.BandView;
import cd.regideso.goma.web.Dto.LoginAttemptView;
import cd.regideso.goma.web.Dto.MailStatus;
import cd.regideso.goma.web.Dto.SiteRequest;
import cd.regideso.goma.web.Dto.SiteView;
import cd.regideso.goma.web.Dto.TariffRequest;
import cd.regideso.goma.web.Dto.TariffView;
import cd.regideso.goma.web.Dto.UserRequest;
import cd.regideso.goma.web.Dto.UserView;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
public class AdminService {

    private final SiteRepo sites;
    private final UserRepo users;
    private final TariffRepo tariffs;
    private final AuditRepo auditRepo;
    private final SecurityRepo securityRepo;
    private final PasswordEncoder encoder;
    private final AuditService audit;
    private final MailService mail;
    private final AppProperties app;
    private final SecurityProperties security;

    public AdminService(SiteRepo sites, UserRepo users, TariffRepo tariffs, AuditRepo auditRepo,
                        SecurityRepo securityRepo, PasswordEncoder encoder, AuditService audit,
                        MailService mail, AppProperties app, SecurityProperties security) {
        this.sites = sites;
        this.users = users;
        this.tariffs = tariffs;
        this.auditRepo = auditRepo;
        this.securityRepo = securityRepo;
        this.encoder = encoder;
        this.audit = audit;
        this.mail = mail;
        this.app = app;
        this.security = security;
    }

    public List<SiteView> sites() {
        return sites.findAll();
    }

    @Transactional
    public SiteView createSite(Actor actor, SiteRequest request) {
        requireAdmin(actor);
        if (request.code() == null || request.code().isBlank() || request.name() == null || request.name().isBlank()) {
            throw ApiException.badRequest("site.fieldsRequired", "Code et nom du site obligatoires");
        }
        UUID id = sites.create(request);
        audit.log(actor, "SITE_CREE", "service_site", id, request.code() + " — " + request.name());
        return sites.findById(id).orElseThrow(() -> ApiException.notFound("site.notFound"));
    }

    @Transactional
    public SiteView updateSite(Actor actor, UUID id, SiteRequest request) {
        requireAdmin(actor);
        sites.findById(id).orElseThrow(() -> ApiException.notFound("site.notFound"));
        sites.update(id, request);
        audit.log(actor, "SITE_MODIFIE", "service_site", id, request.code());
        return sites.findById(id).orElseThrow(() -> ApiException.notFound("site.notFound"));
    }

    public List<UserView> users(Actor actor) {
        requireAdmin(actor);
        return users.findAll();
    }

    @Transactional
    public UserView createUser(Actor actor, UserRequest request) {
        requireAdmin(actor);
        if (request.username() == null || request.username().isBlank()) {
            throw ApiException.badRequest("user.usernameRequired", "Identifiant obligatoire");
        }
        String email = normaliseEmail(request.email());
        boolean generated = request.password() == null || request.password().isBlank();
        if (generated && email == null) {
            throw ApiException.badRequest("user.passwordRequired",
                    "Renseignez un mot de passe temporaire ou une adresse courriel");
        }
        String password = generated ? AccountService.temporaryPassword() : request.password();
        if (!generated) {
            PasswordPolicy.check(request.username(), password);
        }
        Role role = parseRole(request.role());
        if (users.usernameExists(request.username().trim())) {
            throw ApiException.conflict("user.duplicate", "Cet identifiant existe déjà");
        }
        if (email != null && users.emailExists(email, null)) {
            throw ApiException.conflict("user.emailDuplicate", "Cette adresse courriel est déjà utilisée");
        }
        if (needsSite(role) && request.siteId() == null) {
            throw ApiException.badRequest("user.siteRequired", "Un site est obligatoire pour ce rôle");
        }

        UUID id = users.create(request, encoder.encode(password), role.name());
        audit.log(actor, "UTILISATEUR_CREE", "app_user", id, request.username() + " (" + role + ")");
        if (email != null) {
            invite(actor, id, request.username().trim(), request.fullName(), email, password);
        }
        return users.findById(id).orElseThrow(() -> ApiException.notFound("user.notFound"));
    }

    @Transactional
    public UserView unlockUser(Actor actor, UUID id) {
        requireAdmin(actor);
        UserView existing = users.findById(id).orElseThrow(() -> ApiException.notFound("user.notFound"));
        securityRepo.unlock(id);
        audit.log(actor, "COMPTE_DEVERROUILLE", "app_user", id, existing.username());
        return users.findById(id).orElseThrow(() -> ApiException.notFound("user.notFound"));
    }

    /**
     * Réinitialisation par l'administration : un mot de passe temporaire est
     * envoyé au titulaire, qui devra le remplacer à la première connexion.
     */
    @Transactional
    public UserView resetUserPassword(Actor actor, UUID id) {
        requireAdmin(actor);
        UserView existing = users.findById(id).orElseThrow(() -> ApiException.notFound("user.notFound"));
        if (existing.email() == null || existing.email().isBlank()) {
            throw ApiException.conflict("mail.noRecipient",
                    "Ce compte n'a pas d'adresse courriel : renseignez-en une d'abord");
        }

        String temporary = AccountService.temporaryPassword();
        securityRepo.requireChange(id, encoder.encode(temporary));
        audit.log(actor, "MOT_DE_PASSE_REINITIALISE", "app_user", id,
                existing.username() + " — mot de passe temporaire émis");
        invite(actor, id, existing.username(), existing.fullName(), existing.email(), temporary);
        return users.findById(id).orElseThrow(() -> ApiException.notFound("user.notFound"));
    }

    @Transactional
    public UserView resetUserTotp(Actor actor, UUID id) {
        requireAdmin(actor);
        UserView existing = users.findById(id).orElseThrow(() -> ApiException.notFound("user.notFound"));
        securityRepo.clearTotp(id);
        audit.log(actor, "DOUBLE_AUTH_REINITIALISEE", "app_user", id, existing.username());
        return users.findById(id).orElseThrow(() -> ApiException.notFound("user.notFound"));
    }

    private void invite(Actor actor, UUID id, String username, String fullName, String email, String password) {
        try {
            mail.send(email, "Votre accès au système de facturation — REGIDESO NK",
                    mail.invitation(fullName, username, password, app.publicUrl(), security.idleMinutes()));
            audit.log(actor, "INVITATION_ENVOYEE", "app_user", id, email);
        } catch (ApiException ex) {
            audit.log(actor, "INVITATION_ECHEC", "app_user", id, ex.getCode() + " — " + email);
        }
    }

    private String normaliseEmail(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String email = raw.trim();
        if (!email.matches("^[^@\\s]+@[^@\\s]+\\.[A-Za-z]{2,}$")) {
            throw ApiException.badRequest("user.emailInvalid", "Adresse courriel invalide");
        }
        return email;
    }

    @Transactional
    public UserView updateUser(Actor actor, UUID id, UserRequest request) {
        requireAdmin(actor);
        UserView existing = users.findById(id).orElseThrow(() -> ApiException.notFound("user.notFound"));
        Role role = parseRole(request.role());

        if (existing.role().equals("ADMIN") && role != Role.ADMIN && users.countActiveAdmins() <= 1) {
            throw ApiException.conflict("user.lastAdmin", "Impossible de retirer le dernier administrateur");
        }
        if (needsSite(role) && request.siteId() == null) {
            throw ApiException.badRequest("user.siteRequired", "Un site est obligatoire pour ce rôle");
        }

        String email = normaliseEmail(request.email());
        if (email != null && users.emailExists(email, id)) {
            throw ApiException.conflict("user.emailDuplicate", "Cette adresse courriel est déjà utilisée");
        }

        users.update(id, request, role.name());
        if (request.password() != null && !request.password().isBlank()) {
            PasswordPolicy.check(existing.username(), request.password());
            securityRepo.requireChange(id, encoder.encode(request.password()));
        }
        audit.log(actor, "UTILISATEUR_MODIFIE", "app_user", id, existing.username());
        return users.findById(id).orElseThrow(() -> ApiException.notFound("user.notFound"));
    }

    @Transactional
    public void deactivateUser(Actor actor, UUID id) {
        requireAdmin(actor);
        UserView existing = users.findById(id).orElseThrow(() -> ApiException.notFound("user.notFound"));
        if (existing.id().equals(actor.id())) {
            throw ApiException.conflict("user.selfDeactivate", "Vous ne pouvez pas désactiver votre compte");
        }
        if (existing.role().equals("ADMIN") && users.countActiveAdmins() <= 1) {
            throw ApiException.conflict("user.lastAdmin", "Impossible de désactiver le dernier administrateur");
        }
        users.deactivate(id);
        audit.log(actor, "UTILISATEUR_DESACTIVE", "app_user", id, existing.username());
    }

    public List<TariffView> tariffs() {
        return tariffs.findAll();
    }

    @Transactional
    public TariffView createTariff(Actor actor, TariffRequest request) {
        requireAdmin(actor);
        validateTariff(request);
        UUID id = tariffs.create(request);
        audit.log(actor, "TARIF_CREE", "tariff", id, request.code() + " dès " + request.effectiveFrom());
        return tariffs.findAll().stream()
                .filter(t -> t.id().equals(id))
                .findFirst()
                .orElseThrow(() -> ApiException.notFound("tariff.notFound"));
    }

    @Transactional
    public void deactivateTariff(Actor actor, UUID id) {
        requireAdmin(actor);
        tariffs.deactivate(id);
        audit.log(actor, "TARIF_DESACTIVE", "tariff", id, null);
    }

    public AuditPage auditPage(Actor actor, int page, int size, String action, String actorName,
                               String q, LocalDate from, LocalDate to) {
        requireAdmin(actor);
        int limit = Math.min(Math.max(size, 1), 200);
        int offset = Math.max(page, 0) * limit;
        return new AuditPage(
                auditRepo.page(limit, offset, action, actorName, q, from, to),
                auditRepo.count(action, actorName, q, from, to));
    }

    public List<String> auditActions(Actor actor) {
        requireAdmin(actor);
        return auditRepo.actions();
    }

    public List<LoginAttemptView> loginAttempts(Actor actor, int page, int size) {
        requireAdmin(actor);
        int limit = Math.min(Math.max(size, 1), 200);
        return securityRepo.loginAttempts(limit, Math.max(page, 0) * limit);
    }

    public MailStatus mailStatus(Actor actor) {
        requireAdmin(actor);
        MailService.Settings settings = mail.settings();
        return new MailStatus(mail.configured(), settings.host(), settings.port(), settings.ssl(),
                settings.username(),
                settings.from() == null ? "" : settings.from(),
                settings.fromName() == null ? "" : settings.fromName(),
                settings.hasPassword(), settings.storedInApp(), securityRepo.recentMail(20));
    }

    /** Le mot de passe d'application est chiffré avant d'être enregistré. */
    @Transactional
    public MailStatus saveMailSettings(Actor actor, Dto.MailSettingsRequest request) {
        requireAdmin(actor);
        mail.update(request);
        audit.log(actor, "COURRIEL_CONFIG_MODIFIE", "app_setting", null,
                mail.host() + " — " + mail.fromAddress());
        return mailStatus(actor);
    }

    public void sendTestMail(Actor actor, String recipient) {
        requireAdmin(actor);
        String email = normaliseEmail(recipient);
        if (email == null) {
            throw ApiException.badRequest("user.emailInvalid", "Adresse courriel invalide");
        }
        mail.send(email, "Test d'envoi — REGIDESO NK", mail.test(app.publicUrl()));
        audit.log(actor, "COURRIEL_TEST", "mail_log", null, email);
    }

    /** Instant de référence pour l'affichage (le serveur décide, pas le navigateur). */
    public Instant now() {
        return Instant.now();
    }

    private void validateTariff(TariffRequest request) {
        if (request.code() == null || request.code().isBlank() || request.label() == null || request.label().isBlank()) {
            throw ApiException.badRequest("tariff.fieldsRequired", "Code et libellé obligatoires");
        }
        parseCategory(request.category());
        if (request.effectiveFrom() == null) {
            throw ApiException.badRequest("tariff.dateRequired", "Date d'effet obligatoire");
        }
        if (request.bands() == null || request.bands().isEmpty()) {
            throw ApiException.badRequest("tariff.bandsRequired", "Au moins une tranche est nécessaire");
        }

        BigDecimal previousUpper = null;
        for (BandView band : request.bands()) {
            if (band.fromM3() == null || band.pricePerM3() == null || band.pricePerM3().signum() < 0) {
                throw ApiException.badRequest("tariff.bandInvalid", "Tranche invalide");
            }
            if (previousUpper != null && band.fromM3().compareTo(previousUpper) <= 0) {
                throw ApiException.badRequest("tariff.bandsOverlap", "Les tranches se chevauchent");
            }
            if (band.toM3() != null && band.toM3().compareTo(band.fromM3()) <= 0) {
                throw ApiException.badRequest("tariff.bandInvalid", "Tranche invalide");
            }
            previousUpper = band.toM3();
        }
    }

    private void parseCategory(String category) {
        if (category == null || !List.of("MENAGE", "COMMERCE", "INSTITUTION", "BORNE_FONTAINE")
                .contains(category.toUpperCase())) {
            throw ApiException.badRequest("tariff.badCategory", "Catégorie inconnue");
        }
    }

    private Role parseRole(String role) {
        try {
            return Role.valueOf(role == null ? "" : role.toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw ApiException.badRequest("user.badRole", "Rôle inconnu");
        }
    }

    private boolean needsSite(Role role) {
        return role == Role.CAISSIER || role == Role.CHEF_AGENCE;
    }

    private void requireAdmin(Actor actor) {
        if (!actor.canManage()) {
            throw ApiException.forbidden("auth.forbidden");
        }
    }

}
