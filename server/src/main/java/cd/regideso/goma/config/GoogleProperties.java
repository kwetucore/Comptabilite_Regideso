package cd.regideso.goma.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Connexion avec Google (OAuth 2.0, flux « code d'autorisation »).
 *
 * Les identifiants se créent dans Google Cloud Console → « Identifiants » →
 * « ID client OAuth ». L'URI de redirection déclarée chez Google doit être
 * exactement celle saisie ici (GOOGLE_REDIRECT_URI) : le serveur ne la déduit
 * jamais de l'en-tête Host, qui est contrôlable par le client.
 *
 * Sans client ID et secret, le bouton « Continuer avec Google » reste masqué.
 */
@ConfigurationProperties(prefix = "app.google")
public record GoogleProperties(
        String clientId,
        String clientSecret,
        String redirectUri,
        String redirectUriAccounting
) {
    public GoogleProperties {
        if (redirectUri == null || redirectUri.isBlank()) {
            redirectUri = "http://127.0.0.1:5173/api/auth/google/callback";
        }
        if (redirectUriAccounting == null || redirectUriAccounting.isBlank()) {
            redirectUriAccounting = redirectUri;
        }
    }

    /**
     * URI de retour selon l'application d'origine : les deux applications
     * restent séparées, chacune avec sa propre adresse de retour chez Google.
     */
    public String redirectUriFor(boolean accounting) {
        return accounting ? redirectUriAccounting : redirectUri;
    }

    public boolean enabled() {
        return clientId != null && !clientId.isBlank()
                && clientSecret != null && !clientSecret.isBlank();
    }
}
