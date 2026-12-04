package cd.regideso.goma.service;

import cd.regideso.goma.domain.Role;
import cd.regideso.goma.repo.CollaborationRepo;
import cd.regideso.goma.repo.CollaborationRepo.Person;
import cd.regideso.goma.security.Actor;
import cd.regideso.goma.web.ApiException;
import cd.regideso.goma.web.Dto;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

/**
 * Collaboration interne : une demande est approuvée par un rôle strictement
 * supérieur à celui de son auteur ; les messages et les notifications sont
 * réservés à leurs destinataires.
 */
@Service
public class CollaborationService {

    private final CollaborationRepo repo;
    private final AuditService audit;

    public CollaborationService(CollaborationRepo repo, AuditService audit) {
        this.repo = repo;
        this.audit = audit;
    }

    public Dto.CollaborationSummary summary(Actor actor) {
        return new Dto.CollaborationSummary(
                repo.pendingApprovalsFor(actor.role().approvalRank()),
                repo.unreadMessages(actor.id()),
                repo.unreadNotifications(actor.id()));
    }

    public List<Dto.ApprovalView> approvals(Actor actor) {
        return repo.approvalsFor(actor.id(), actor.role().approvalRank());
    }

    @Transactional
    public Dto.ApprovalView request(Actor actor, Dto.ApprovalRequest body) {
        String title = body == null ? null : trim(body.title());
        if (title == null || title.isEmpty()) {
            throw ApiException.badRequest("collab.titleRequired", "Intitulé de la demande obligatoire");
        }
        if (title.length() > 160) {
            title = title.substring(0, 160);
        }
        String detail = body.detail() == null ? null : body.detail().trim();

        UUID id = repo.createApproval(actor.id(), title, detail);
        for (Person approver : repo.activePeople()) {
            if (approver.roleEnum().approvalRank() > actor.role().approvalRank()) {
                repo.notify(approver.id(), "APPROBATION",
                        id, "Demande à approuver : " + title + " — " + actor.name());
            }
        }
        audit.log(actor, "APPROBATION_DEMANDEE", "approval_request", id, title);
        return repo.approval(id).orElseThrow(() -> ApiException.notFound("collab.approvalNotFound"));
    }

    @Transactional
    public Dto.ApprovalView decide(Actor actor, UUID id, Dto.ApprovalDecision body) {
        Dto.ApprovalView approval = repo.approval(id)
                .orElseThrow(() -> ApiException.notFound("collab.approvalNotFound"));
        if (!"PENDING".equals(approval.status())) {
            throw ApiException.conflict("collab.alreadyDecided", "Cette demande a déjà été tranchée");
        }
        if (approval.createdBy().equals(actor.id())) {
            throw ApiException.forbidden("collab.selfApproval");
        }
        if (Role.valueOf(approval.createdByRole()).approvalRank() >= actor.role().approvalRank()) {
            throw ApiException.forbidden("collab.notSuperior");
        }
        if (body == null || body.approved() == null) {
            throw ApiException.badRequest("collab.decisionRequired", "Décision obligatoire");
        }
        String note = body.note() == null ? null : body.note().trim();
        if (note != null && note.length() > 500) {
            note = note.substring(0, 500);
        }

        boolean approved = body.approved();
        if (!repo.decide(id, approved, actor.id(), note)) {
            throw ApiException.conflict("collab.alreadyDecided", "Cette demande a déjà été tranchée");
        }
        repo.notify(approval.createdBy(), "DECISION", id,
                (approved ? "Demande approuvée" : "Demande refusée") + " : " + approval.title()
                        + " — " + actor.name());
        audit.log(actor, approved ? "APPROBATION_ACCORDEE" : "APPROBATION_REFUSEE",
                "approval_request", id, approval.title());
        return repo.approval(id).orElseThrow(() -> ApiException.notFound("collab.approvalNotFound"));
    }

    public List<Dto.ContactView> contacts(Actor actor) {
        return repo.activePeople().stream()
                .filter(person -> !person.id().equals(actor.id()))
                .map(person -> new Dto.ContactView(person.id(), person.username(), person.fullName(),
                        person.role(), person.siteName()))
                .toList();
    }

    @Transactional
    public List<Dto.MessageView> thread(Actor actor, UUID other) {
        requirePerson(other);
        repo.markThreadRead(actor.id(), other);
        return repo.thread(actor.id(), other);
    }

    public List<Dto.MessageView> conversations(Actor actor) {
        return repo.conversations(actor.id());
    }

    @Transactional
    public Dto.MessageView send(Actor actor, Dto.MessageRequest body) {
        if (body == null || body.toUserId() == null) {
            throw ApiException.badRequest("collab.recipientRequired", "Destinataire obligatoire");
        }
        if (body.toUserId().equals(actor.id())) {
            throw ApiException.badRequest("collab.selfMessage", "Vous ne pouvez pas vous écrire à vous-même");
        }
        Person recipient = requirePerson(body.toUserId());
        String text = trim(body.body());
        if (text == null || text.isEmpty()) {
            throw ApiException.badRequest("collab.bodyRequired", "Message vide");
        }
        if (text.length() > 4000) {
            text = text.substring(0, 4000);
        }

        UUID id = repo.send(actor.id(), recipient.id(), text);
        repo.notify(recipient.id(), "MESSAGE", id, "Nouveau message de " + actor.name());
        audit.log(actor, "MESSAGE_ENVOYE", "app_message", id, recipient.fullName());
        return new Dto.MessageView(id, actor.id(), actor.name(), recipient.id(), recipient.fullName(),
                text, java.time.Instant.now(), false, true);
    }

    public List<Dto.NotificationView> notifications(Actor actor) {
        return repo.notifications(actor.id(), 50);
    }

    @Transactional
    public void markNotificationsRead(Actor actor) {
        repo.markNotificationsRead(actor.id());
    }

    private Person requirePerson(UUID id) {
        return repo.person(id)
                .orElseThrow(() -> ApiException.notFound("collab.userNotFound"));
    }

    private String trim(String value) {
        return value == null ? null : value.trim();
    }
}
