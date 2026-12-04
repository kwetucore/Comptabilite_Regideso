package cd.regideso.goma.service;

import cd.regideso.goma.repo.InvoiceRepo;
import cd.regideso.goma.repo.PaymentRepo;
import cd.regideso.goma.repo.SequenceRepo;
import cd.regideso.goma.repo.SiteRepo;
import cd.regideso.goma.security.Actor;
import cd.regideso.goma.web.ApiException;
import cd.regideso.goma.web.Dto.InvoiceView;
import cd.regideso.goma.web.Dto.PaymentRequest;
import cd.regideso.goma.web.Dto.ReceiptView;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Encaissement au guichet.
 *
 * Aucun paiement en ligne : l'abonné paie en espèces (ou mobile money déjà
 * réglé hors système) et le guichet enregistre l'opération. La facture est
 * verrouillée pendant l'écriture, le reçu est numéroté sans trou par site et
 * par jour, et une clé d'idempotence empêche tout double encaissement si le
 * réseau coupe après l'envoi.
 *
 */
@Service
public class PaymentService {

    private static final List<String> METHODS = List.of("ESPECES", "MOBILE_MONEY", "VIREMENT", "CHEQUE");
    private static final DateTimeFormatter DAY = DateTimeFormatter.BASIC_ISO_DATE;

    private final InvoiceRepo invoices;
    private final PaymentRepo payments;
    private final SequenceRepo sequences;
    private final SiteRepo sites;
    private final AuditService audit;
    private final Clock clock;

    public PaymentService(InvoiceRepo invoices, PaymentRepo payments, SequenceRepo sequences,
                          SiteRepo sites, AuditService audit, Clock clock) {
        this.invoices = invoices;
        this.payments = payments;
        this.sequences = sequences;
        this.sites = sites;
        this.audit = audit;
        this.clock = clock;
    }

    @Transactional
    public ReceiptView pay(Actor actor, PaymentRequest request) {
        actor.requireCollect();

        if (request.invoiceId() == null) {
            throw ApiException.badRequest("payment.invoiceRequired", "Facture obligatoire");
        }
        BigDecimal amount = normalizeAmount(request.amount());

        String key = keyOf(request.idempotencyKey());

        Optional<UUID> replay = payments.findByKey(key);
        if (replay.isPresent()) {
            return payments.receipt(replay.get()).orElseThrow(() -> ApiException.notFound("receipt.notFound"));
        }

        InvoiceView invoice = invoices.lockForUpdate(request.invoiceId())
                .orElseThrow(() -> ApiException.notFound("invoice.notFound"));

        actor.requireAccessTo(invoice.siteId());

        if ("ANNULEE".equals(invoice.status())) {
            throw ApiException.conflict("payment.cancelled", "Facture annulée");
        }

        BigDecimal balance = invoice.total().subtract(invoice.paidAmount());
        if (balance.signum() <= 0) {
            throw ApiException.conflict("payment.settled", "Cette facture est déjà soldée");
        }
        if (amount.compareTo(balance) > 0) {
            throw ApiException.badRequest("payment.overpay",
                    "Le montant dépasse le solde de " + balance.toPlainString() + " CDF");
        }

        String method = methodOf(request.method());
        LocalDate businessDate = LocalDate.now(clock);
        String receiptNumber = receiptNumber(invoice.siteId(), businessDate);

        UUID paymentId = payments.insert(receiptNumber, invoice.id(), invoice.siteId(),
                amount, method, request.payerName(), actor.id(), businessDate, key);
        invoices.addPayment(invoice.id(), amount);

        audit.log(actor, "ENCAISSEMENT", "payment", paymentId,
                receiptNumber + " — " + amount.toPlainString() + " CDF sur " + invoice.number()
                        + " (" + invoice.subscriberReference() + ")");

        return payments.receipt(paymentId).orElseThrow(() -> ApiException.notFound("receipt.notFound"));
    }

    public ReceiptView receipt(Actor actor, UUID paymentId) {
        return payments.receipt(paymentId)
                .orElseThrow(() -> ApiException.notFound("receipt.notFound"));
    }

    public List<cd.regideso.goma.web.Dto.PaymentView> byInvoice(Actor actor, UUID invoiceId) {
        return payments.byInvoice(invoiceId);
    }

    private BigDecimal normalizeAmount(BigDecimal value) {
        BigDecimal amount = value == null ? null : value.setScale(2, RoundingMode.HALF_UP);
        if (amount == null || amount.signum() <= 0) {
            throw ApiException.badRequest("payment.amountInvalid", "Montant invalide");
        }
        return amount;
    }

    private String methodOf(String requested) {
        String method = requested == null ? "ESPECES" : requested.toUpperCase();
        if (!METHODS.contains(method)) {
            throw ApiException.badRequest("payment.methodInvalid", "Mode de paiement inconnu");
        }
        return method;
    }

    private String keyOf(String requested) {
        return requested == null || requested.isBlank() ? UUID.randomUUID().toString() : requested.trim();
    }

    private String receiptNumber(UUID siteId, LocalDate businessDate) {
        String siteCode = sites.codeOf(siteId);
        int sequence = sequences.next(siteId, "REC", businessDate.format(DAY));
        return String.format("REC-%s-%s-%05d", siteCode, businessDate.format(DAY), sequence);
    }
}
