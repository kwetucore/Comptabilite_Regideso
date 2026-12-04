package cd.regideso.goma.service;

import cd.regideso.goma.repo.ReadingRepo;
import cd.regideso.goma.repo.SubscriberRepo;
import cd.regideso.goma.security.Actor;
import cd.regideso.goma.web.ApiException;
import cd.regideso.goma.web.Dto.PendingReading;
import cd.regideso.goma.web.Dto.ReadingRequest;
import cd.regideso.goma.web.Dto.ReadingView;
import cd.regideso.goma.web.Dto.SubscriberView;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Saisie des relevés.
 *
 * Règles : un seul relevé par abonné et par période, index croissant, volume
 * borné. Un relevé est immuable ; toute correction passe par le journal.
 */
@Service
public class ReadingService {

    /** Au-delà de ce volume mensuel, la saisie est refusée comme erreur manifeste. */
    private static final BigDecimal MAX_MONTHLY_VOLUME = new BigDecimal("20000");

    private final ReadingRepo readings;
    private final SubscriberRepo subscribers;
    private final AuditService audit;
    private final Clock clock;

    public ReadingService(ReadingRepo readings, SubscriberRepo subscribers, AuditService audit, Clock clock) {
        this.readings = readings;
        this.subscribers = subscribers;
        this.audit = audit;
        this.clock = clock;
    }

    public List<ReadingView> list(Actor actor, UUID siteId, Integer year, Integer month, String query) {
        return readings.list(actor.siteFilter(siteId), year, month, query, 300);
    }

    public List<PendingReading> pending(Actor actor, UUID siteId, int year, int month) {
        return readings.pending(actor.siteFilter(siteId), year, month);
    }

    @Transactional
    public ReadingView create(Actor actor, ReadingRequest request) {
        if (request.subscriberId() == null) {
            throw ApiException.badRequest("reading.subscriberRequired", "Abonné obligatoire");
        }
        if (request.currentIndex() == null) {
            throw ApiException.badRequest("reading.indexRequired", "Index du compteur obligatoire");
        }

        SubscriberView subscriber = subscribers.findById(request.subscriberId())
                .orElseThrow(() -> ApiException.notFound("subscriber.notFound"));

        actor.requireAccessTo(subscriber.siteId());

        if (!"ACTIF".equals(subscriber.status())) {
            throw ApiException.conflict("reading.inactive", "Abonné suspendu ou résilié : relevé impossible");
        }

        LocalDate today = LocalDate.now(clock);
        int year = request.periodYear() != null ? request.periodYear() : today.getYear();
        int month = request.periodMonth() != null ? request.periodMonth() : today.getMonthValue();

        if (month < 1 || month > 12) {
            throw ApiException.badRequest("reading.badPeriod", "Période invalide");
        }

        LocalDate readOn = request.readOn() != null ? request.readOn() : today;
        if (readOn.isAfter(today.plusDays(1))) {
            throw ApiException.badRequest("reading.futureDate", "La date de relevé ne peut pas être future");
        }

        if (readings.existsForPeriod(subscriber.id(), year, month)) {
            throw ApiException.conflict("reading.alreadyExists",
                    "Un relevé existe déjà pour cet abonné sur cette période");
        }

        BigDecimal previous = readings.previousIndex(subscriber.id(), year, month);
        BigDecimal current = request.currentIndex().setScale(2, java.math.RoundingMode.HALF_UP);

        if (current.compareTo(previous) < 0) {
            throw ApiException.badRequest("reading.backwards",
                    "Index inférieur au relevé précédent (" + previous.stripTrailingZeros().toPlainString() + " m³)");
        }

        BigDecimal volume = current.subtract(previous);
        if (volume.compareTo(MAX_MONTHLY_VOLUME) > 0) {
            throw ApiException.badRequest("reading.tooHigh",
                    "Volume inhabituel : vérifiez l'index relevé");
        }

        String source = request.source() == null ? "RELEVE" : request.source().toUpperCase();
        if (!source.equals("RELEVE") && !source.equals("ESTIMATION")) {
            source = "RELEVE";
        }

        UUID id = readings.insert(subscriber.id(), year, month, previous, current, volume, readOn,
                actor.id(), source);

        audit.log(actor, "RELEVE_SAISI", "meter_reading", id,
                subscriber.reference() + " — index " + current.toPlainString() + " m³ ("
                        + volume.toPlainString() + " m³ sur " + year + "-" + String.format("%02d", month) + ")");

        return readings.findById(id).orElseThrow(() -> ApiException.notFound("reading.notFound"));
    }
}
