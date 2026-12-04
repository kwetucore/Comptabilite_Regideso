package cd.regideso.goma.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Règles de sécurité des comptes.
 *
 * @param secretKey         clé AES (32 octets, base64) protégeant les secrets TOTP
 * @param keyFile           fichier de clé généré si APP_SECRET_KEY n'est pas fourni
 * @param loginMaxAttempts  échecs tolérés avant verrouillage
 * @param lockMinutes       durée du verrouillage
 * @param idleMinutes       inactivité maximale d'une session (le serveur coupe aussi)
 * @param resetTokenMinutes validité d'un lien de réinitialisation
 */
@ConfigurationProperties(prefix = "app.security")
public record SecurityProperties(
        String secretKey,
        String keyFile,
        int loginMaxAttempts,
        int lockMinutes,
        int idleMinutes,
        int resetTokenMinutes
) {
    public SecurityProperties {
        if (keyFile == null || keyFile.isBlank()) {
            keyFile = "secrets/app.key";
        }
        if (loginMaxAttempts <= 0) {
            loginMaxAttempts = 5;
        }
        if (lockMinutes <= 0) {
            lockMinutes = 15;
        }
        if (idleMinutes <= 0) {
            idleMinutes = 30;
        }
        if (resetTokenMinutes <= 0) {
            resetTokenMinutes = 60;
        }
    }
}
