package cd.regideso.goma.web;

import cd.regideso.goma.security.Actor;
import cd.regideso.goma.security.AppUserPrincipal;
import cd.regideso.goma.service.AdminService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api")
public class AdminController {

    private final AdminService service;

    public AdminController(AdminService service) {
        this.service = service;
    }

    /** Liste des sites, utile à tous les sélecteurs de l'interface. */
    @GetMapping("/sites")
    public List<Dto.SiteView> sites() {
        return service.sites();
    }

    @PostMapping("/admin/sites")
    public Dto.SiteView createSite(@AuthenticationPrincipal AppUserPrincipal principal,
                                   @RequestBody Dto.SiteRequest request) {
        return service.createSite(Actor.from(principal), request);
    }

    @PutMapping("/admin/sites/{id}")
    public Dto.SiteView updateSite(@AuthenticationPrincipal AppUserPrincipal principal,
                                   @PathVariable UUID id,
                                   @RequestBody Dto.SiteRequest request) {
        return service.updateSite(Actor.from(principal), id, request);
    }

    @GetMapping("/admin/users")
    public List<Dto.UserView> users(@AuthenticationPrincipal AppUserPrincipal principal) {
        return service.users(Actor.from(principal));
    }

    @PostMapping("/admin/users")
    public Dto.UserView createUser(@AuthenticationPrincipal AppUserPrincipal principal,
                                   @RequestBody Dto.UserRequest request) {
        return service.createUser(Actor.from(principal), request);
    }

    @PutMapping("/admin/users/{id}")
    public Dto.UserView updateUser(@AuthenticationPrincipal AppUserPrincipal principal,
                                   @PathVariable UUID id,
                                   @RequestBody Dto.UserRequest request) {
        return service.updateUser(Actor.from(principal), id, request);
    }

    @DeleteMapping("/admin/users/{id}")
    public ResponseEntity<Void> deactivateUser(@AuthenticationPrincipal AppUserPrincipal principal,
                                             @PathVariable UUID id) {
        service.deactivateUser(Actor.from(principal), id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/admin/tariffs")
    public List<Dto.TariffView> tariffs() {
        return service.tariffs();
    }

    @PostMapping("/admin/tariffs")
    public Dto.TariffView createTariff(@AuthenticationPrincipal AppUserPrincipal principal,
                                       @RequestBody Dto.TariffRequest request) {
        return service.createTariff(Actor.from(principal), request);
    }

    @DeleteMapping("/admin/tariffs/{id}")
    public ResponseEntity<Void> deactivateTariff(@AuthenticationPrincipal AppUserPrincipal principal,
                                                 @PathVariable UUID id) {
        service.deactivateTariff(Actor.from(principal), id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/admin/audit")
    public Dto.AuditPage audit(@AuthenticationPrincipal AppUserPrincipal principal,
                               @RequestParam(defaultValue = "0") int page,
                               @RequestParam(defaultValue = "50") int size,
                               @RequestParam(required = false) String action,
                               @RequestParam(required = false) String actor,
                               @RequestParam(required = false) String q,
                               @RequestParam(required = false)
                               @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                               @RequestParam(required = false)
                               @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.auditPage(Actor.from(principal), page, size, action, actor, q, from, to);
    }

    @GetMapping("/admin/audit/actions")
    public List<String> auditActions(@AuthenticationPrincipal AppUserPrincipal principal) {
        return service.auditActions(Actor.from(principal));
    }

    @GetMapping("/admin/security/logins")
    public List<Dto.LoginAttemptView> logins(@AuthenticationPrincipal AppUserPrincipal principal,
                                             @RequestParam(defaultValue = "0") int page,
                                             @RequestParam(defaultValue = "50") int size) {
        return service.loginAttempts(Actor.from(principal), page, size);
    }

    @PostMapping("/admin/users/{id}/unlock")
    public Dto.UserView unlock(@AuthenticationPrincipal AppUserPrincipal principal, @PathVariable UUID id) {
        return service.unlockUser(Actor.from(principal), id);
    }

    @PostMapping("/admin/users/{id}/password-reset")
    public Dto.UserView resetPassword(@AuthenticationPrincipal AppUserPrincipal principal,
                                      @PathVariable UUID id) {
        return service.resetUserPassword(Actor.from(principal), id);
    }

    @PostMapping("/admin/users/{id}/2fa-reset")
    public Dto.UserView resetTotp(@AuthenticationPrincipal AppUserPrincipal principal,
                                 @PathVariable UUID id) {
        return service.resetUserTotp(Actor.from(principal), id);
    }

    @GetMapping("/admin/mail")
    public Dto.MailStatus mail(@AuthenticationPrincipal AppUserPrincipal principal) {
        return service.mailStatus(Actor.from(principal));
    }

    @PutMapping("/admin/mail/settings")
    public Dto.MailStatus saveMailSettings(@AuthenticationPrincipal AppUserPrincipal principal,
                                           @RequestBody Dto.MailSettingsRequest body) {
        return service.saveMailSettings(Actor.from(principal), body);
    }

    @PostMapping("/admin/mail/test")
    public ResponseEntity<Void> testMail(@AuthenticationPrincipal AppUserPrincipal principal,
                                         @RequestBody Dto.ForgotPasswordRequest body) {
        service.sendTestMail(Actor.from(principal), body == null ? null : body.login());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/health")
    public java.util.Map<String, String> health() {
        return java.util.Map.of("status", "ok");
    }
}
