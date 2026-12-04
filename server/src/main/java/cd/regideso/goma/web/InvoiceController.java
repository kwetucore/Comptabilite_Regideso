package cd.regideso.goma.web;

import cd.regideso.goma.repo.InvoiceRepo;
import cd.regideso.goma.security.Actor;
import cd.regideso.goma.security.AppUserPrincipal;
import cd.regideso.goma.service.AuditService;
import cd.regideso.goma.service.BillingService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/invoices")
public class InvoiceController {

    private final InvoiceRepo invoices;
    private final BillingService billing;
    private final AuditService audit;
    private final cd.regideso.goma.service.AccountingService accounting;

    public InvoiceController(InvoiceRepo invoices, BillingService billing, AuditService audit,
                             cd.regideso.goma.service.AccountingService accounting) {
        this.invoices = invoices;
        this.billing = billing;
        this.audit = audit;
        this.accounting = accounting;
    }

    @GetMapping
    public Dto.Page<Dto.InvoiceView> list(@AuthenticationPrincipal AppUserPrincipal principal,
                                          @RequestParam(required = false) String q,
                                          @RequestParam(required = false) UUID siteId,
                                          @RequestParam(required = false) String status,
                                          @RequestParam(required = false) Integer year,
                                          @RequestParam(required = false) Integer month,
                                          @RequestParam(defaultValue = "0") int page,
                                          @RequestParam(defaultValue = "25") int size) {
        Actor actor = Actor.from(principal);
        int limit = Math.min(Math.max(size, 1), 100);
        return invoices.page(q, actor.siteFilter(siteId), status, year, month, limit,
                Math.max(page, 0) * limit);
    }

    @GetMapping("/{id}")
    public Dto.InvoiceView get(@AuthenticationPrincipal AppUserPrincipal principal, @PathVariable UUID id) {
        Dto.InvoiceView invoice = invoices.findById(id)
                .orElseThrow(() -> ApiException.notFound("invoice.notFound"));
        Actor.from(principal).requireAccessTo(invoice.siteId());
        return invoice;
    }

    /** Émission des factures de la période à partir des relevés saisis. */
    @PostMapping("/generate")
    public Dto.BillingResult generate(@AuthenticationPrincipal AppUserPrincipal principal,
                                      @RequestBody Dto.BillingRequest request) {
        return billing.run(Actor.from(principal), request);
    }

    @PostMapping("/{id}/cancel")
    public Dto.InvoiceView cancel(@AuthenticationPrincipal AppUserPrincipal principal, @PathVariable UUID id) {
        Actor actor = Actor.from(principal);
        if (!actor.canManage()) {
            throw ApiException.forbidden("auth.forbidden");
        }
        Dto.InvoiceView invoice = invoices.findById(id)
                .orElseThrow(() -> ApiException.notFound("invoice.notFound"));
        if (!"IMPAYEE".equals(invoice.status())) {
            throw ApiException.conflict("invoice.notCancellable",
                    "Seule une facture impayée peut être annulée");
        }
        accounting.requireOpenPeriod(invoice.periodYear(), invoice.periodMonth());
        invoices.cancel(id);
        audit.log(actor, "FACTURE_ANNULEE", "invoice", id, invoice.number());
        return invoices.findById(id).orElseThrow(() -> ApiException.notFound("invoice.notFound"));
    }
}
