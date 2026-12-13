package cd.regideso.goma.web;

import cd.regideso.goma.config.SecurityProperties;
import cd.regideso.goma.domain.Role;
import cd.regideso.goma.repo.SecurityRepo;
import cd.regideso.goma.repo.SecurityRepo.SecurityUser;
import cd.regideso.goma.security.Actor;
import cd.regideso.goma.security.AppUserPrincipal;
import cd.regideso.goma.service.AccountService;
import cd.regideso.goma.service.AuditService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Session de travail : ouverture (mot de passe puis code TOTP si activé),
 * consultation, changement de mot de passe, oubli et double authentification.
 *
 * Aucun jeton n'est remis au navigateur : le cookie de session est HttpOnly.
 * La session n'est ouverte qu'une fois les deux facteurs vérifiés.
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final String SESSION_MUST_CHANGE = "mustChangePassword";

    private final AuthenticationManager authenticationManager;
    private final SecurityContextRepository contextRepository;
    private final SecurityRepo securityRepo;
    private final AccountService accounts;
    private final AuditService audit;
    private final SecurityProperties props;

    public AuthController(AuthenticationManager authenticationManager,
                          SecurityContextRepository contextRepository,
                          SecurityRepo securityRepo,
                          AccountService accounts,
                          AuditService audit,
                          SecurityProperties props) {
        this.authenticationManager = authenticationManager;
        this.contextRepository = contextRepository;
        this.securityRepo = securityRepo;
        this.accounts = accounts;
        this.audit = audit;
        this.props = props;
    }

    @PostMapping("/login")
    public Dto.SessionUser login(@RequestBody Dto.LoginRequest body,
                                 HttpServletRequest request,
                                 HttpServletResponse response) {
        if (body == null || body.username() == null || body.username().isBlank()
                || body.password() == null || body.password().isEmpty()) {
            throw ApiException.badRequest("auth.fieldsRequired", "Identifiant et mot de passe obligatoires");
        }

        String username = body.username().trim();
        String ip = clientIp(request);
        accounts.assertNotLocked(username, ip);

        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(username, body.password()));
        } catch (AuthenticationException ex) {
            accounts.recordFailure(username, ip, "MOT_DE_PASSE");
            audit.log(new Actor(null, username, Role.CAISSIER, null),
                    "CONNEXION_ECHEC", "app_user", null, "Mot de passe refusé");
            throw ex;
        }

        AppUserPrincipal principal = (AppUserPrincipal) authentication.getPrincipal();
        accounts.verifySecondFactor(principal.id(), body.totp(), ip);

        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        contextRepository.saveContext(context, request, response);
        HttpSession session = request.getSession(true);

        SecurityUser fresh = accounts.requireUser(principal.id());
        session.setAttribute(SESSION_MUST_CHANGE, fresh.mustChangePassword());
        accounts.finishLogin(principal, ip, fresh.mustChangePassword());

        return session(fresh, principal);
    }

    @GetMapping("/me")
    public Dto.SessionUser me(@AuthenticationPrincipal AppUserPrincipal principal,
                              HttpServletRequest request) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "auth.required", "Session expirée");
        }
        SecurityUser fresh = accounts.requireUser(principal.id());
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.setAttribute(SESSION_MUST_CHANGE, fresh.mustChangePassword());
        }
        return session(fresh, principal);
    }

    /** Sert au navigateur pour savoir si la session est encore vivante (minuteur d'inactivité). */
    @GetMapping("/ping")
    public ResponseEntity<Void> ping() {
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest request,
                                       @AuthenticationPrincipal AppUserPrincipal principal) {
        if (principal != null) {
            audit.log(Actor.from(principal), "DECONNEXION", "app_user", principal.id(), principal.username());
        }
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        SecurityContextHolder.clearContext();
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/change-password")
    public Dto.SessionUser changePassword(@RequestBody Dto.ChangePasswordRequest body,
                                          @AuthenticationPrincipal AppUserPrincipal principal,
                                          HttpServletRequest request) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "auth.required", "Session expirée");
        }
        if (body == null) {
            throw ApiException.badRequest("auth.fieldsRequired", "Champs obligatoires");
        }
        accounts.changePassword(principal.id(), principal.username(), principal.passwordHash(),
                body.currentPassword(), body.newPassword());

        HttpSession session = request.getSession(false);
        if (session != null) {
            session.setAttribute(SESSION_MUST_CHANGE, false);
        }
        SecurityUser fresh = accounts.requireUser(principal.id());
        return session(fresh, principal);
    }

    @PostMapping("/password/forgot")
    public ResponseEntity<Void> forgot(@RequestBody Dto.ForgotPasswordRequest body) {
        accounts.requestReset(body == null ? null : body.login(),
                body != null && "accounting".equalsIgnoreCase(body.app()));
        // Réponse identique que le compte existe ou non.
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/password/reset")
    public ResponseEntity<Void> reset(@RequestBody Dto.ResetPasswordRequest body) {
        if (body == null) {
            throw ApiException.badRequest("auth.resetInvalid", "Lien de réinitialisation invalide");
        }
        if (body.token() != null && !body.token().isBlank()) {
            accounts.resetWithToken(body.token(), body.newPassword());
        } else {
            accounts.resetWithCode(body.login(), body.code(), body.newPassword());
        }
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/2fa/setup")
    public Dto.TotpSetup setup(@AuthenticationPrincipal AppUserPrincipal principal) {
        require(principal);
        return accounts.startTotp(principal.id(), principal.username());
    }

    @PostMapping("/2fa/enable")
    public Dto.SessionUser enable(@RequestBody Dto.TotpCode body,
                                  @AuthenticationPrincipal AppUserPrincipal principal) {
        require(principal);
        accounts.enableTotp(principal.id(), principal.username(), body == null ? null : body.code());
        SecurityUser fresh = accounts.requireUser(principal.id());
        return session(fresh, principal);
    }

    @PostMapping("/2fa/disable")
    public Dto.SessionUser disable(@RequestBody Dto.PasswordConfirm body,
                                   @AuthenticationPrincipal AppUserPrincipal principal) {
        require(principal);
        accounts.disableTotp(principal.id(), principal.username(),
                body == null ? null : body.password(), principal.passwordHash());
        SecurityUser fresh = accounts.requireUser(principal.id());
        return session(fresh, principal);
    }

    private Dto.SessionUser session(SecurityUser user, AppUserPrincipal principal) {
        return new Dto.SessionUser(
                principal.id(),
                principal.username(),
                principal.fullName(),
                user.email(),
                principal.role().name(),
                principal.siteId(),
                principal.siteCode(),
                principal.siteName(),
                principal.role().canBill(),
                principal.role().canCollect(),
                principal.role() == Role.ADMIN || principal.role() == Role.DIRECTEUR,
                user.mustChangePassword(),
                user.totpEnabled(),
                props.idleMinutes());
    }

    private void require(AppUserPrincipal principal) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "auth.required", "Session expirée");
        }
    }

    private String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
