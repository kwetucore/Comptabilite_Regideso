package cd.regideso.goma.web;

import cd.regideso.goma.config.AppProperties;
import cd.regideso.goma.repo.SecurityRepo.SecurityUser;
import cd.regideso.goma.security.AppUserPrincipal;
import cd.regideso.goma.security.DbUserDetailsService;
import cd.regideso.goma.service.AccountService;
import cd.regideso.goma.service.GoogleAuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * Connexion avec Google.
 *
 * Le navigateur va de la page de connexion à Google, puis revient sur
 * /api/auth/google/callback : c'est le serveur qui ouvre la session, jamais la
 * page. L'état anti-CSRF est tiré au hasard et gardé en session ; il est
 * comparé à celui renvoyé par Google.
 *
 * Si le compte a activé la double authentification, la session n'est pas
 * ouverte au retour de Google : le code de l'application d'authentification est
 * encore exigé (POST /api/auth/google/finish).
 */
@RestController
@RequestMapping("/api/auth/google")
public class GoogleController {

    private static final Logger log = LoggerFactory.getLogger(GoogleController.class);

    private static final String STATE = "google.state";
    private static final String TARGET = "google.target";
    private static final String PENDING = "google.pending";
    private static final String MUST_CHANGE = "mustChangePassword";

    private static final SecureRandom RANDOM = new SecureRandom();

    private final GoogleAuthService google;
    private final AccountService accounts;
    private final DbUserDetailsService users;
    private final SecurityContextRepository contextRepository;
    private final AppProperties app;

    public GoogleController(GoogleAuthService google, AccountService accounts, DbUserDetailsService users,
                            SecurityContextRepository contextRepository, AppProperties app) {
        this.google = google;
        this.accounts = accounts;
        this.users = users;
        this.contextRepository = contextRepository;
        this.app = app;
    }

    /**
     * Réglages publics de la page de connexion : le bouton Google n'est
     * affiché que s'il est réellement configuré, et l'application comptable y
     * lit l'adresse du site pour son lien « mot de passe oublié ».
     */
    @GetMapping("/available")
    public Map<String, Object> available() {
        return Map.of("enabled", google.enabled(), "publicUrl", app.publicUrl());
    }

    @GetMapping("/start")
    public void start(@RequestParam(required = false) String target,
                      HttpServletRequest request,
                      HttpServletResponse response) throws IOException {
        boolean accounting = "accounting".equalsIgnoreCase(target);
        HttpSession session = request.getSession(true);
        session.setAttribute(TARGET, accounting);
        session.removeAttribute(PENDING);

        if (!google.enabled()) {
            response.sendRedirect(returnUrl(accounting, "google=disabled"));
            return;
        }
        String state = randomState();
        session.setAttribute(STATE, state);
        response.sendRedirect(google.authorizationUrl(state, redirectUri(accounting)));
    }

    @GetMapping("/callback")
    public void callback(@RequestParam(required = false) String code,
                         @RequestParam(required = false) String state,
                         @RequestParam(required = false) String error,
                         HttpServletRequest request,
                         HttpServletResponse response) throws IOException {
        HttpSession session = request.getSession(false);
        boolean accounting = session != null && Boolean.TRUE.equals(session.getAttribute(TARGET));
        if (session == null) {
            response.sendRedirect(returnUrl(accounting, "google=state"));
            return;
        }

        Object expected = session.getAttribute(STATE);
        session.removeAttribute(STATE);
        session.removeAttribute(PENDING);

        if (error != null || code == null || code.isBlank()) {
            response.sendRedirect(returnUrl(accounting, "google=denied"));
            return;
        }
        if (!(expected instanceof String expectedState) || state == null || !same(expectedState, state)) {
            log.warn("Retour Google refusé : état anti-CSRF invalide");
            response.sendRedirect(returnUrl(accounting, "google=state"));
            return;
        }

        try {
            GoogleAuthService.Identity identity = google.identity(code, redirectUri(accounting));
            Optional<SecurityUser> found = google.account(identity);
            if (found.isEmpty()) {
                log.info("Connexion Google sans compte REGIDESO correspondant");
                response.sendRedirect(returnUrl(accounting, "google=noaccount"));
                return;
            }

            SecurityUser user = found.get();
            AppUserPrincipal principal = users.loadUserByUsername(user.username());
            if (!principal.isEnabled()) {
                response.sendRedirect(returnUrl(accounting, "google=inactive"));
                return;
            }

            if (user.totpEnabled()) {
                session.setAttribute(PENDING, user.id());
                response.sendRedirect(returnUrl(accounting, "google=totp"));
                return;
            }

            openSession(principal, user, request, response);
            response.sendRedirect(returnUrl(accounting, "google=ok"));
        } catch (ApiException ex) {
            log.warn("Connexion Google échouée : {}", ex.getCode());
            response.sendRedirect(returnUrl(accounting, "google=failed"));
        }
    }

    /** Second facteur du compte, après un retour de Google réussi. */
    @PostMapping("/finish")
    public ResponseEntity<Void> finish(@RequestBody(required = false) Dto.TotpCode body,
                                       HttpServletRequest request,
                                       HttpServletResponse response) {
        HttpSession session = request.getSession(false);
        if (session == null || !(session.getAttribute(PENDING) instanceof UUID userId)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "auth.googleFailed",
                    "La connexion avec Google a échoué");
        }
        accounts.verifySecondFactor(userId, body == null ? null : body.code(), clientIp(request));

        SecurityUser user = accounts.requireUser(userId);
        AppUserPrincipal principal = users.loadUserByUsername(user.username());
        session.removeAttribute(PENDING);
        openSession(principal, user, request, response);
        return ResponseEntity.noContent().build();
    }

    private void openSession(AppUserPrincipal principal, SecurityUser user,
                             HttpServletRequest request, HttpServletResponse response) {
        Authentication authentication = new UsernamePasswordAuthenticationToken(
                principal, principal.getPassword(), principal.getAuthorities());

        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        contextRepository.saveContext(context, request, response);

        HttpSession session = request.getSession(true);
        session.setAttribute(MUST_CHANGE, user.mustChangePassword());
        accounts.finishGoogleLogin(principal, clientIp(request), user.mustChangePassword());
    }

    /** Adresse de retour déclarée chez Google pour l'application concernée. */
    private String redirectUri(boolean accounting) {
        return google.redirectUriFor(accounting);
    }

    private String returnUrl(boolean accounting, String query) {
        String base = accounting ? app.accountingUrl() : app.publicUrl();
        String path = accounting ? "/" : "/connexion";
        return base + path + "?" + query;
    }

    private static String randomState() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static boolean same(String expected, String actual) {
        return MessageDigest.isEqual(
                expected.getBytes(java.nio.charset.StandardCharsets.UTF_8),
                actual.getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }

    private String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
