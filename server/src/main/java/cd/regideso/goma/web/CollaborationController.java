package cd.regideso.goma.web;

import cd.regideso.goma.security.Actor;
import cd.regideso.goma.security.AppUserPrincipal;
import cd.regideso.goma.service.CollaborationService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

/**
 * Collaboration entre agents : demandes soumises à un supérieur, messagerie
 * interne et notifications. Toutes les décisions de périmètre (rang
 * hiérarchique, destinataire) sont prises côté serveur.
 */
@RestController
@RequestMapping("/api/collab")
public class CollaborationController {

    private final CollaborationService service;

    public CollaborationController(CollaborationService service) {
        this.service = service;
    }

    @GetMapping("/summary")
    public Dto.CollaborationSummary summary(@AuthenticationPrincipal AppUserPrincipal principal) {
        return service.summary(Actor.from(principal));
    }

    @GetMapping("/approvals")
    public List<Dto.ApprovalView> approvals(@AuthenticationPrincipal AppUserPrincipal principal) {
        return service.approvals(Actor.from(principal));
    }

    @PostMapping("/approvals")
    public Dto.ApprovalView request(@AuthenticationPrincipal AppUserPrincipal principal,
                                    @RequestBody Dto.ApprovalRequest body) {
        return service.request(Actor.from(principal), body);
    }

    @PostMapping("/approvals/{id}/decide")
    public Dto.ApprovalView decide(@AuthenticationPrincipal AppUserPrincipal principal,
                                   @PathVariable UUID id,
                                   @RequestBody Dto.ApprovalDecision body) {
        return service.decide(Actor.from(principal), id, body);
    }

    @GetMapping("/contacts")
    public List<Dto.ContactView> contacts(@AuthenticationPrincipal AppUserPrincipal principal) {
        return service.contacts(Actor.from(principal));
    }

    @GetMapping("/messages")
    public List<Dto.MessageView> thread(@AuthenticationPrincipal AppUserPrincipal principal,
                                        @RequestParam UUID with) {
        return service.thread(Actor.from(principal), with);
    }

    @GetMapping("/conversations")
    public List<Dto.MessageView> conversations(@AuthenticationPrincipal AppUserPrincipal principal) {
        return service.conversations(Actor.from(principal));
    }

    @PostMapping("/messages")
    public Dto.MessageView send(@AuthenticationPrincipal AppUserPrincipal principal,
                                @RequestBody Dto.MessageRequest body) {
        return service.send(Actor.from(principal), body);
    }

    @GetMapping("/notifications")
    public List<Dto.NotificationView> notifications(@AuthenticationPrincipal AppUserPrincipal principal) {
        return service.notifications(Actor.from(principal));
    }

    @PostMapping("/notifications/read")
    public ResponseEntity<Void> markRead(@AuthenticationPrincipal AppUserPrincipal principal) {
        service.markNotificationsRead(Actor.from(principal));
        return ResponseEntity.noContent().build();
    }
}
