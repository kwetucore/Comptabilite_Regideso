package cd.regideso.goma.service;

import cd.regideso.goma.config.MailProperties;
import cd.regideso.goma.repo.SecurityRepo;
import cd.regideso.goma.repo.SettingRepo;
import cd.regideso.goma.security.SecretBox;
import cd.regideso.goma.web.ApiException;
import cd.regideso.goma.web.Dto;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.util.Locale;
import java.util.Properties;

/**
 * Courriels de service : invitation d'un nouvel agent, réinitialisation de mot
 * de passe, code à six chiffres.
 *
 * Le compte expéditeur est authentifié par un mot de passe d'application
 * (validation en deux étapes activée sur la boîte, puis « mots de passe des
 * applications »). Les réglages se saisissent dans Administration → Courriels
 * et sont conservés en base : le mot de passe est chiffré (AES-256-GCM) et
 * n'est jamais renvoyé au navigateur ni écrit dans un journal. À défaut de
 * réglage en base, les variables APP_MAIL_* du fichier .env servent de repli.
 *
 * Chaque envoi est tracé dans mail_log : en cas de contestation, on sait qui a
 * reçu quoi et quand. Le mot de passe n'y figure jamais.
 */
@Service
public class MailService {

    private static final Logger log = LoggerFactory.getLogger(MailService.class);

    /** Réglages effectifs de l'envoi. Le mot de passe n'est jamais exposé. */
    public record Settings(
            String host,
            int port,
            boolean ssl,
            String username,
            String from,
            String fromName,
            String password,
            boolean storedInApp,
            String redirectTo
    ) {
        public boolean hasPassword() {
            return password != null && !password.isBlank();
        }

        public boolean usable() {
            return hasPassword() && username != null && !username.isBlank();
        }
    }

    private static final String KEY_USERNAME = "mail.username";
    private static final String KEY_PASSWORD = "mail.password";
    private static final String KEY_FROM = "mail.from";
    private static final String KEY_FROM_NAME = "mail.from_name";
    private static final String KEY_HOST = "mail.host";
    private static final String KEY_PORT = "mail.port";
    private static final String KEY_SSL = "mail.ssl";

    private final MailProperties props;
    private final SecurityRepo repo;
    private final SettingRepo settingsRepo;
    private final SecretBox box;

    private volatile Settings settings;
    private volatile JavaMailSenderImpl sender;

    public MailService(MailProperties props, SecurityRepo repo, SettingRepo settingsRepo, SecretBox box) {
        this.props = props;
        this.repo = repo;
        this.settingsRepo = settingsRepo;
        this.box = box;
        refresh();
    }

    // --- Réglages ---------------------------------------------------------

    public Settings settings() {
        return settings;
    }

    public boolean configured() {
        return props.enabled() && settings.usable();
    }

    public String fromAddress() {
        return settings.from() == null ? "" : settings.from();
    }

    public String host() {
        return settings.host() + ":" + settings.port() + (settings.ssl() ? " (TLS)" : " (STARTTLS)");
    }

    /**
     * Enregistre les réglages saisis par l'administrateur. Un mot de passe
     * laissé vide conserve celui déjà enregistré.
     */
    public synchronized void update(Dto.MailSettingsRequest request) {
        if (request == null) {
            return;
        }

        boolean ssl = request.ssl() == null ? settings.ssl() : request.ssl();
        String host = text(request.host(), settings.host());
        if (host == null || host.isBlank()) {
            host = "smtp.gmail.com";
        }
        int port = request.port() == null || request.port() <= 0
                ? (ssl ? 465 : 587)
                : request.port();
        if (port < 1 || port > 65535) {
            throw ApiException.badRequest("mail.badPort", "Port SMTP invalide");
        }
        String username = normaliseEmail(text(request.username(), settings.username()));
        String from = normaliseEmail(text(request.from(), settings.from()));
        if (from == null) {
            from = username;
        }
        String fromName = text(request.fromName(), settings.fromName());

        settingsRepo.put(KEY_HOST, host.trim().toLowerCase(Locale.ROOT));
        settingsRepo.put(KEY_PORT, Integer.toString(port));
        settingsRepo.put(KEY_SSL, Boolean.toString(ssl));
        settingsRepo.put(KEY_USERNAME, username == null ? "" : username);
        settingsRepo.put(KEY_FROM, from == null ? "" : from);
        settingsRepo.put(KEY_FROM_NAME, fromName == null ? "" : fromName);

        String password = secret(request.password());
        if (password != null) {
            settingsRepo.put(KEY_PASSWORD, box.encrypt(password));
        }

        refresh();
        log.info("Réglages d'envoi mis à jour : {} ({}), expéditeur {}", host, port, from);
    }

    private synchronized void refresh() {
        Settings resolved;
        try {
            resolved = resolve();
        } catch (RuntimeException ex) {
            log.warn("Réglages d'envoi en base illisibles, repli sur .env : {}", ex.getMessage());
            resolved = fromEnvironment();
        }
        this.settings = resolved;
        this.sender = build(resolved);
    }

    private Settings resolve() {
        String username = text(read(KEY_USERNAME), props.username());
        String from = text(read(KEY_FROM), props.from());
        if (from == null || from.isBlank()) {
            from = username;
        }
        String fromName = text(read(KEY_FROM_NAME), props.fromName());
        String host = text(read(KEY_HOST), props.host());
        boolean ssl = bool(read(KEY_SSL), props.ssl());
        int port = integer(read(KEY_PORT), props.port() > 0 ? props.port() : (ssl ? 465 : 587));
        String password = storedPassword();
        boolean stored = read(KEY_USERNAME) != null || read(KEY_PASSWORD) != null;
        return new Settings(host, port, ssl, blankToNull(username), blankToNull(from),
                blankToNull(fromName), password, stored, props.redirectTo());
    }

    private Settings fromEnvironment() {
        String from = props.from() == null || props.from().isBlank() ? props.username() : props.from();
        boolean ssl = props.ssl();
        int port = props.port() > 0 ? props.port() : (ssl ? 465 : 587);
        return new Settings(props.host(), port, ssl, blankToNull(props.username()),
                blankToNull(from), blankToNull(props.fromName()), secret(props.password()), false,
                props.redirectTo());
    }

    private String storedPassword() {
        String stored = read(KEY_PASSWORD);
        if (stored != null && !stored.isBlank()) {
            try {
                return secret(box.decrypt(stored));
            } catch (RuntimeException ex) {
                log.warn("Mot de passe d'application illisible en base : {}", ex.getMessage());
            }
        }
        return secret(props.password());
    }

    private String read(String key) {
        return settingsRepo.get(key).orElse(null);
    }

    private JavaMailSenderImpl build(Settings current) {
        JavaMailSenderImpl impl = new JavaMailSenderImpl();
        impl.setHost(current.host());
        impl.setPort(current.port());
        impl.setUsername(current.username());
        impl.setPassword(current.password());
        impl.setDefaultEncoding("UTF-8");

        // Protocole « smtp » dans tous les cas : le chiffrement se choisit par
        // mail.smtp.ssl.enable (port 465) ou par STARTTLS (port 587).
        impl.setProtocol("smtp");

        Properties mail = impl.getJavaMailProperties();
        mail.put("mail.transport.protocol", "smtp");
        mail.put("mail.smtp.auth", current.usable() ? "true" : "false");
        mail.put("mail.smtp.connectiontimeout", "10000");
        mail.put("mail.smtp.timeout", "20000");
        mail.put("mail.smtp.writetimeout", "20000");
        if (current.ssl()) {
            mail.put("mail.smtp.ssl.enable", "true");
            mail.put("mail.smtp.ssl.trust", current.host());
        } else {
            mail.put("mail.smtp.ssl.enable", "false");
            mail.put("mail.smtp.starttls.enable", "true");
            mail.put("mail.smtp.starttls.required", "true");
        }
        return impl;
    }

    // --- Envoi ------------------------------------------------------------

    public void send(String to, String subject, String body) {
        if (to == null || to.isBlank()) {
            throw ApiException.badRequest("mail.noRecipient",
                    "Aucune adresse courriel n'est enregistrée pour ce compte");
        }
        if (!configured()) {
            throw ApiException.conflict("mail.notConfigured",
                    "L'envoi de courriels n'est pas configuré sur le serveur");
        }

        Settings current = settings;
        JavaMailSenderImpl client = sender;

        // Regroupement éventuel : un seul destinataire surveillé en reçoit
        // tous les messages ; le destinataire réel reste visible dans le sujet.
        String recipient = to.trim();
        String delivery = current.redirectTo() == null ? recipient : current.redirectTo();
        String sentSubject = current.redirectTo() == null
                ? subject
                : "[" + recipient + "] " + subject;

        MimeMessage message = client.createMimeMessage();
        try {
            MimeMessageHelper helper = new MimeMessageHelper(message, false, "UTF-8");
            helper.setFrom(current.from(), current.fromName());
            helper.setTo(delivery);
            helper.setSubject(sentSubject);
            helper.setText(body, false);
            client.send(message);
            repo.logMail(recipient, sentSubject, "ENVOYE", current.redirectTo() == null
                    ? null
                    : "regroupé vers " + delivery);
        } catch (MailException | MessagingException | java.io.UnsupportedEncodingException ex) {
            String detail = ex.getMessage() == null ? ex.getClass().getSimpleName() : ex.getMessage();
            repo.logMail(recipient, sentSubject, "ECHEC", abbreviate(detail));
            log.warn("Envoi du courriel à {} impossible : {}", to, detail);
            throw new ApiException(HttpStatus.BAD_GATEWAY, "mail.failed",
                    "Le courriel n'a pas pu être envoyé");
        }
    }

    // --- Modèles de message -----------------------------------------------

    public String invitation(String fullName, String username, String temporaryPassword,
                             String publicUrl, int idleMinutes) {
        return """
                Bonjour %s,

                Un compte vient d'être ouvert à votre nom sur le système de facturation
                de l'eau de REGIDESO NK.

                   Identifiant : %s
                   Mot de passe temporaire : %s

                Connectez-vous ici : %s/connexion

                Le système vous demandera de choisir un mot de passe personnel dès la
                première connexion. Ce mot de passe temporaire ne doit pas être
                communiqué ni conservé. La session se ferme après %d minutes
                d'inactivité.

                Si vous n'êtes pas à l'origine de cette demande, signalez-le au service
                informatique sans répondre à ce message.

                REGIDESO NK — Service de facturation de l'eau
                """.formatted(value(fullName), username, temporaryPassword, publicUrl, idleMinutes);
    }

    public String passwordReset(String fullName, String username, String link, String code, int minutes) {
        return """
                Bonjour %s,

                Une réinitialisation de votre mot de passe a été demandée pour le
                compte « %s » du système de facturation de l'eau de REGIDESO NK.

                Deux moyens, au choix.

                1. Ouvrez ce lien :

                   %s

                2. Ou saisissez ce code à six chiffres sur la page de
                   réinitialisation, avec votre identifiant :

                   %s

                Le lien et le code sont valables %d minutes et ne servent qu'une
                seule fois. Si vous n'avez rien demandé, ignorez ce message : votre
                mot de passe actuel reste valable.

                REGIDESO NK — Service de facturation de l'eau
                """.formatted(value(fullName), username, link, code, minutes);
    }

    public String test(String publicUrl) {
        return """
                Ceci est un message de test du système de facturation de l'eau de
                REGIDESO NK.

                Si vous recevez ce message, l'envoi des courriels de service fonctionne :
                invitations d'agents, réinitialisations de mot de passe et codes de
                vérification partiront normalement.

                Site public : %s
                """.formatted(publicUrl);
    }

    // --- Outils -----------------------------------------------------------

    private String value(String fullName) {
        return fullName == null || fullName.isBlank() ? "Madame, Monsieur" : fullName.trim();
    }

    private String abbreviate(String detail) {
        return detail.length() <= 380 ? detail : detail.substring(0, 380);
    }

    private String text(String preferred, String fallback) {
        String value = preferred == null || preferred.isBlank() ? fallback : preferred;
        return value == null ? null : value.trim();
    }

    private boolean bool(String raw, boolean fallback) {
        if (raw == null || raw.isBlank()) {
            return fallback;
        }
        return Boolean.parseBoolean(raw.trim());
    }

    private int integer(String raw, int fallback) {
        if (raw == null || raw.isBlank()) {
            return fallback;
        }
        try {
            return Integer.parseInt(raw.trim());
        } catch (NumberFormatException ex) {
            return fallback;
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

    /** Les mots de passe d'application sont souvent affichés par groupes de 4. */
    private String secret(String raw) {
        if (raw == null) {
            return null;
        }
        String cleaned = raw.replaceAll("\\s+", "");
        return cleaned.isBlank() ? null : cleaned;
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
