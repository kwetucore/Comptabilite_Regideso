package cd.regideso.goma.service;

import cd.regideso.goma.repo.InvoiceRepo;
import cd.regideso.goma.repo.ReadingRepo;
import cd.regideso.goma.repo.SiteRepo;
import cd.regideso.goma.repo.SubscriberRepo;
import cd.regideso.goma.security.Actor;
import cd.regideso.goma.web.ApiException;
import cd.regideso.goma.web.Dto.Page;
import cd.regideso.goma.web.Dto.SubscriberDetail;
import cd.regideso.goma.web.Dto.SubscriberRequest;
import cd.regideso.goma.web.Dto.SubscriberView;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
public class SubscriberService {

    private static final List<String> CATEGORIES = List.of("MENAGE", "COMMERCE", "INSTITUTION", "BORNE_FONTAINE");
    private static final List<String> STATUSES = List.of("ACTIF", "SUSPENDU", "RESILIE");
    private static final List<String> PAYER_TYPES = List.of("PRIVE", "PUBLIC", "ONG");

    private final SubscriberRepo subscribers;
    private final ReadingRepo readings;
    private final InvoiceRepo invoices;
    private final SiteRepo sites;
    private final AuditService audit;

    public SubscriberService(SubscriberRepo subscribers, ReadingRepo readings, InvoiceRepo invoices,
                             SiteRepo sites, AuditService audit) {
        this.subscribers = subscribers;
        this.readings = readings;
        this.invoices = invoices;
        this.sites = sites;
        this.audit = audit;
    }

    public Page<SubscriberView> search(Actor actor, String query, UUID siteId, String status,
                                       int page, int size) {
        int limit = Math.min(Math.max(size, 1), 100);
        int offset = Math.max(page, 0) * limit;
        String normalized = status == null || status.isBlank() ? null : status.toUpperCase();
        if (normalized != null && !STATUSES.contains(normalized)) {
            throw ApiException.badRequest("subscriber.badStatus", "Statut inconnu");
        }
        return subscribers.page(query, actor.siteFilter(siteId), normalized, limit, offset);
    }

    public SubscriberDetail detail(Actor actor, UUID id) {
        SubscriberView subscriber = subscribers.findById(id)
                .orElseThrow(() -> ApiException.notFound("subscriber.notFound"));
        actor.requireAccessTo(subscriber.siteId());
        return new SubscriberDetail(subscriber, readings.bySubscriber(id), invoices.bySubscriber(id));
    }

    public SubscriberView findByReference(Actor actor, String reference) {
        SubscriberView subscriber = subscribers.findByReference(reference)
                .orElseThrow(() -> ApiException.notFound("subscriber.notFound"));
        actor.requireAccessTo(subscriber.siteId());
        return subscriber;
    }

    @Transactional
    public SubscriberView create(Actor actor, SubscriberRequest request) {
        validate(actor, request);

        String reference = request.reference() == null || request.reference().isBlank()
                ? subscribers.nextReference(sites.codeOf(request.siteId()))
                : request.reference().trim().toUpperCase();

        if (subscribers.referenceExists(reference)) {
            throw ApiException.conflict("subscriber.duplicate", "Cette référence est déjà attribuée");
        }

        SubscriberRequest normalized = request.withReference(reference);
        UUID id = subscribers.create(normalized);
        audit.log(actor, "ABONNE_CREE", "subscriber", id, reference + " — " + request.fullName());

        return subscribers.findById(id).orElseThrow(() -> ApiException.notFound("subscriber.notFound"));
    }

    @Transactional
    public SubscriberView update(Actor actor, UUID id, SubscriberRequest request) {
        SubscriberView existing = subscribers.findById(id)
                .orElseThrow(() -> ApiException.notFound("subscriber.notFound"));
        actor.requireAccessTo(existing.siteId());
        validate(actor, request);

        if (request.status() != null && !STATUSES.contains(request.status().toUpperCase())) {
            throw ApiException.badRequest("subscriber.badStatus", "Statut inconnu");
        }

        SubscriberRequest normalized = request.withReference(existing.reference());
        subscribers.update(id, normalized);

        audit.log(actor, "ABONNE_MODIFIE", "subscriber", id, existing.reference());
        return subscribers.findById(id).orElseThrow(() -> ApiException.notFound("subscriber.notFound"));
    }
    private void validate(Actor actor, SubscriberRequest request) {
        if (request.fullName() == null || request.fullName().isBlank()) {
            throw ApiException.badRequest("subscriber.nameRequired", "Nom de l'abonné obligatoire");
        }
        if (request.siteId() == null) {
            throw ApiException.badRequest("subscriber.siteRequired", "Site de rattachement obligatoire");
        }
        if (sites.findById(request.siteId()).isEmpty()) {
            throw ApiException.badRequest("site.notFound", "Site inconnu");
        }
        actor.requireAccessTo(request.siteId());

        String category = request.category() == null ? "MENAGE" : request.category().toUpperCase();
        if (!CATEGORIES.contains(category)) {
            throw ApiException.badRequest("subscriber.badCategory", "Catégorie inconnue");
        }
        String payer = request.payerType() == null ? "PRIVE" : request.payerType().toUpperCase();
        if (!PAYER_TYPES.contains(payer)) {
            throw ApiException.badRequest("subscriber.badPayer", "Type de payeur inconnu");
        }
        if (request.initialIndex() != null && request.initialIndex().signum() < 0) {
            throw ApiException.badRequest("subscriber.badIndex", "Index initial invalide");
        }
    }
}
