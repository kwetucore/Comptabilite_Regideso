package cd.regideso.goma.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

/**
 * Réglages d'exploitation.
 *
 * @param timezone       fuseau des opérations de caisse (Goma, UTC+2)
 * @param currency       devise de facturation
 * @param demoData       insère des abonnés et un historique fictifs au démarrage
 * @param allowedOrigins origines autorisées à appeler l'API (développement Vite)
 * @param publicUrl      adresse du site, utilisée dans les liens des courriels
 * @param accountingUrl  adresse de l'application comptable (retour de Google)
 */
@ConfigurationProperties(prefix = "app")
public record AppProperties(
        String timezone,
        String currency,
        boolean demoData,
        List<String> allowedOrigins,
        String publicUrl,
        String accountingUrl
) {
    public AppProperties {
        if (timezone == null || timezone.isBlank()) {
            timezone = "Africa/Lubumbashi";
        }
        if (currency == null || currency.isBlank()) {
            currency = "CDF";
        }
        if (allowedOrigins == null) {
            allowedOrigins = List.of();
        }
        if (publicUrl == null || publicUrl.isBlank()) {
            publicUrl = "http://127.0.0.1:5173";
        }
        while (publicUrl.endsWith("/")) {
            publicUrl = publicUrl.substring(0, publicUrl.length() - 1);
        }
        if (accountingUrl == null || accountingUrl.isBlank()) {
            accountingUrl = "http://127.0.0.1:5174";
        }
        while (accountingUrl.endsWith("/")) {
            accountingUrl = accountingUrl.substring(0, accountingUrl.length() - 1);
        }
    }
}
