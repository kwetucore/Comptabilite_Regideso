package cd.regideso.goma.service;

import cd.regideso.goma.config.GoogleProperties;
import cd.regideso.goma.repo.SecurityRepo;
import cd.regideso.goma.repo.SecurityRepo.SecurityUser;
import cd.regideso.goma.web.ApiException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Locale;
import java.util.Optional;

/**
 * Connexion Google : échange du code d'autorisation contre un jeton, lecture
 * du profil, puis rattachement à un compte REGIDESO existant.
 *
 * Aucun compte n'est créé : une adresse Google inconnue est refusée. Le lien
 * google_sub est posé à la première connexion réussie, sur une adresse déjà
 * enregistrée dans app_user et vérifiée par Google.
 */
@Service
public class GoogleAuthService {

    private static final Logger log = LoggerFactory.getLogger(GoogleAuthService.class);

    private static final String AUTHORIZE = "https://accounts.google.com/o/oauth2/v2/auth";
    private static final String TOKEN = "https://oauth2.googleapis.com/token";
    private static final String USERINFO = "https://openidconnect.googleapis.com/v1/userinfo";

    /** Profil Google retenu après vérification. */
    public record Identity(String subject, String email) {
    }

    private final GoogleProperties props;
    private final SecurityRepo repo;
    private final ObjectMapper json;
    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    public GoogleAuthService(GoogleProperties props, SecurityRepo repo, ObjectMapper json) {
        this.props = props;
        this.repo = repo;
        this.json = json;
    }

    public boolean enabled() {
        return props.enabled();
    }

    /** URI de retour déclarée chez Google pour l'application concernée. */
    public String redirectUriFor(boolean accounting) {
        return props.redirectUriFor(accounting);
    }

    /** Adresse vers laquelle envoyer le navigateur pour consentir. */
    public String authorizationUrl(String state, String redirectUri) {
        String query = "client_id=" + encode(props.clientId())
                + "&redirect_uri=" + encode(redirectUri)
                + "&response_type=code"
                + "&scope=" + encode("openid email profile")
                + "&state=" + encode(state)
                + "&access_type=online"
                + "&prompt=select_account";
        return AUTHORIZE + "?" + query;
    }

    /**
     * Échange le code reçu de Google contre le profil de l'utilisateur.
     * Refuse une adresse non vérifiée : sans elle, un tiers pourrait
     * revendiquer l'adresse d'un agent.
     */
    public Identity identity(String code, String redirectUri) {
        try {
            String form = "code=" + encode(code)
                    + "&client_id=" + encode(props.clientId())
                    + "&client_secret=" + encode(props.clientSecret())
                    + "&redirect_uri=" + encode(redirectUri)
                    + "&grant_type=authorization_code";

            HttpRequest tokenRequest = HttpRequest.newBuilder(URI.create(TOKEN))
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .header("Accept", "application/json")
                    .timeout(Duration.ofSeconds(15))
                    .POST(HttpRequest.BodyPublishers.ofString(form))
                    .build();
            HttpResponse<String> tokenResponse = http.send(tokenRequest, HttpResponse.BodyHandlers.ofString());
            if (tokenResponse.statusCode() != 200) {
                log.warn("Google a refusé l'échange du code : HTTP {} — {}",
                        tokenResponse.statusCode(), abbreviate(tokenResponse.body()));
                throw failure();
            }
            JsonNode token = json.readTree(tokenResponse.body());
            String access = token.path("access_token").asText("");
            if (access.isBlank()) {
                throw failure();
            }

            HttpRequest profileRequest = HttpRequest.newBuilder(URI.create(USERINFO))
                    .header("Authorization", "Bearer " + access)
                    .header("Accept", "application/json")
                    .timeout(Duration.ofSeconds(15))
                    .GET()
                    .build();
            HttpResponse<String> profileResponse = http.send(profileRequest, HttpResponse.BodyHandlers.ofString());
            if (profileResponse.statusCode() != 200) {
                log.warn("Profil Google illisible : HTTP {}", profileResponse.statusCode());
                throw failure();
            }
            JsonNode profile = json.readTree(profileResponse.body());
            String subject = profile.path("sub").asText("");
            String email = profile.path("email").asText("");
            boolean verified = profile.path("email_verified").asBoolean(false);
            if (subject.isBlank() || email.isBlank() || !verified) {
                log.warn("Connexion Google refusée : adresse absente ou non vérifiée");
                throw failure();
            }
            return new Identity(subject, email.trim().toLowerCase(Locale.ROOT));
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw failure();
        } catch (IOException ex) {
            log.warn("Connexion Google interrompue : {}", ex.getMessage());
            throw failure();
        }
    }

    /**
     * Compte REGIDESO correspondant au profil : d'abord par identifiant Google
     * déjà lié, sinon par adresse courriel enregistrée (le lien est alors
     * mémorisé). Aucun compte n'est créé au passage.
     */
    public Optional<SecurityUser> account(Identity identity) {
        Optional<SecurityUser> linked = repo.findByGoogleSub(identity.subject());
        if (linked.isPresent()) {
            return linked;
        }
        Optional<SecurityUser> byEmail = repo.findByEmail(identity.email());
        byEmail.ifPresent(user -> {
            repo.linkGoogle(user.id(), identity.subject());
            log.info("Compte {} lié à Google", user.username());
        });
        return byEmail;
    }

    private ApiException failure() {
        return new ApiException(HttpStatus.BAD_GATEWAY, "auth.googleFailed",
                "La connexion avec Google a échoué");
    }

    private static String encode(String value) {
        return URLEncoder.encode(value == null ? "" : value, StandardCharsets.UTF_8);
    }

    private static String abbreviate(String text) {
        if (text == null) {
            return "";
        }
        return text.length() <= 200 ? text : text.substring(0, 200) + "…";
    }
}
