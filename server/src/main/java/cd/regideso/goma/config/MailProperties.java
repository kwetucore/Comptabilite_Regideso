package cd.regideso.goma.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Envoi des courriels de service (invitation, réinitialisation).
 *
 * L'authentification se fait par « mot de passe d'application » : le compte
 * expéditeur active la validation en deux étapes puis crée un mot de passe
 * dédié que l'on place dans la variable APP_MAIL_APP_PASSWORD. Aucun mot de
 * passe de boîte n'est stocké dans le dépôt.
 */
@ConfigurationProperties(prefix = "app.mail")
public record MailProperties(
        boolean enabled,
        String host,
        int port,
        boolean ssl,
        String username,
        String password,
        String from,
        String fromName,
        /**
         * Adresse de regroupement : quand elle est renseignée, tous les
         * courriels de service y sont envoyés à la place du destinataire réel
         * (le destinataire d'origine reste rappelé dans le sujet). Utile en
         * développement ou pour une boîte de supervision unique.
         */
        String redirectTo
) {
    public MailProperties {
        if (host == null || host.isBlank()) {
            host = "smtp.gmail.com";
        }
        if (port <= 0) {
            port = ssl ? 465 : 587;
        }
        if (from == null || from.isBlank()) {
            from = username == null ? "" : username.trim();
        }
        if (fromName == null || fromName.isBlank()) {
            fromName = "REGIDESO NK";
        }
        redirectTo = redirectTo == null || redirectTo.isBlank() ? null : redirectTo.trim();
    }

    /** Un envoi n'est possible que si un compte expéditeur et son mot de passe sont fournis. */
    public boolean configured() {
        return enabled
                && username != null && !username.isBlank()
                && password != null && !password.isBlank();
    }
}
