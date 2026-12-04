package cd.regideso.goma.web;

import cd.regideso.goma.security.Actor;
import cd.regideso.goma.security.AppUserPrincipal;
import cd.regideso.goma.service.AccountingService;
import org.springframework.format.annotation.DateTimeFormat;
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
@RequestMapping("/api/accounting")
public class AccountingController {

    private final AccountingService service;

    public AccountingController(AccountingService service) {
        this.service = service;
    }

    @GetMapping("/aging")
    public Dto.AgingReport aging(@AuthenticationPrincipal AppUserPrincipal principal,
                                 @RequestParam(required = false)
                                 @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate asOf,
                                 @RequestParam(required = false) UUID siteId) {
        return service.aging(Actor.from(principal), asOf, siteId);
    }

    @GetMapping("/journal")
    public Dto.JournalReport journal(@AuthenticationPrincipal AppUserPrincipal principal,
                                     @RequestParam(required = false)
                                     @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                     @RequestParam(required = false)
                                     @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                     @RequestParam(required = false) UUID siteId) {
        return service.journal(Actor.from(principal), from, to, siteId);
    }

    @GetMapping("/summary")
    public Dto.AccountingSummary summary(@AuthenticationPrincipal AppUserPrincipal principal,
                                         @RequestParam(required = false) Integer year,
                                         @RequestParam(required = false) Integer month,
                                         @RequestParam(required = false) UUID siteId) {
        return service.summary(Actor.from(principal), year, month, siteId);
    }

    @GetMapping("/overview")
    public Dto.AccountingOverview overview(@AuthenticationPrincipal AppUserPrincipal principal,
                                           @RequestParam(required = false) Integer year,
                                           @RequestParam(required = false) Integer month,
                                           @RequestParam(required = false) UUID siteId) {
        return service.overview(Actor.from(principal), year, month, siteId);
    }

    @GetMapping("/trial-balance")
    public Dto.TrialBalanceReport trialBalance(@AuthenticationPrincipal AppUserPrincipal principal,
                                               @RequestParam(required = false)
                                               @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                               @RequestParam(required = false)
                                               @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                               @RequestParam(required = false) UUID siteId) {
        return service.trialBalance(Actor.from(principal), from, to, siteId);
    }

    @GetMapping("/statements")
    public Dto.FinancialStatements statements(@AuthenticationPrincipal AppUserPrincipal principal,
                                              @RequestParam(required = false) Integer year,
                                              @RequestParam(required = false) Integer month,
                                              @RequestParam(required = false) UUID siteId) {
        return service.statements(Actor.from(principal), year, month, siteId);
    }

    @GetMapping("/vat")
    public Dto.VatReport vat(@AuthenticationPrincipal AppUserPrincipal principal,
                             @RequestParam(required = false) Integer year,
                             @RequestParam(required = false) Integer month,
                             @RequestParam(required = false) UUID siteId) {
        return service.vat(Actor.from(principal), year, month, siteId);
    }

    @GetMapping("/accounts")
    public List<Dto.AccountView> accounts(@AuthenticationPrincipal AppUserPrincipal principal) {
        return service.accounts(Actor.from(principal));
    }

    @GetMapping("/periods")
    public List<Dto.AccountingPeriod> periods(@AuthenticationPrincipal AppUserPrincipal principal) {
        return service.periods(Actor.from(principal));
    }

    @PostMapping("/periods/close")
    public List<Dto.AccountingPeriod> close(@AuthenticationPrincipal AppUserPrincipal principal,
                                            @RequestBody Dto.ClosePeriodRequest request) {
        return service.closePeriod(Actor.from(principal),
                request == null ? null : request.year(),
                request == null ? null : request.month(),
                request == null ? null : request.note());
    }

    @GetMapping("/deposits")
    public List<Dto.Deposit> deposits(@AuthenticationPrincipal AppUserPrincipal principal,
                                      @RequestParam(required = false) UUID siteId,
                                      @RequestParam(defaultValue = "50") int limit) {
        return service.deposits(Actor.from(principal), siteId, limit);
    }

    @PostMapping("/deposits")
    public List<Dto.Deposit> deposit(@AuthenticationPrincipal AppUserPrincipal principal,
                                     @RequestBody Dto.DepositRequest request) {
        return service.deposit(Actor.from(principal), request);
    }

    @GetMapping("/charges")
    public List<Dto.ChargeItem> charges(@AuthenticationPrincipal AppUserPrincipal principal) {
        return service.charges(Actor.from(principal));
    }

    @PostMapping("/charges")
    public List<Dto.ChargeItem> createCharge(@AuthenticationPrincipal AppUserPrincipal principal,
                                             @RequestBody Dto.ChargeRequest request) {
        return service.createCharge(Actor.from(principal), request);
    }

    @PutMapping("/charges/{id}")
    public List<Dto.ChargeItem> updateCharge(@AuthenticationPrincipal AppUserPrincipal principal,
                                             @PathVariable UUID id,
                                             @RequestBody Dto.ChargeRequest request) {
        return service.updateCharge(Actor.from(principal), id, request);
    }

    @PostMapping("/charges/{id}/activate")
    public List<Dto.ChargeItem> activateCharge(@AuthenticationPrincipal AppUserPrincipal principal,
                                               @PathVariable UUID id) {
        return service.setChargeActive(Actor.from(principal), id, true);
    }

    @PostMapping("/charges/{id}/deactivate")
    public List<Dto.ChargeItem> deactivateCharge(@AuthenticationPrincipal AppUserPrincipal principal,
                                                 @PathVariable UUID id) {
        return service.setChargeActive(Actor.from(principal), id, false);
    }

    @DeleteMapping("/charges/{id}")
    public List<Dto.ChargeItem> deleteCharge(@AuthenticationPrincipal AppUserPrincipal principal,
                                             @PathVariable UUID id) {
        return service.deleteCharge(Actor.from(principal), id);
    }

    @GetMapping("/rentals")
    public List<Dto.MeterRental> rentals(@AuthenticationPrincipal AppUserPrincipal principal) {
        return service.rentals(Actor.from(principal));
    }

    @PutMapping("/rentals/{caliber}")
    public List<Dto.MeterRental> saveRental(@AuthenticationPrincipal AppUserPrincipal principal,
                                            @PathVariable String caliber,
                                            @RequestBody Dto.MeterRental request) {
        return service.saveRental(Actor.from(principal), caliber, request);
    }

    @GetMapping("/penalties/settings")
    public Dto.PenaltySettings penaltySettings(@AuthenticationPrincipal AppUserPrincipal principal) {
        return service.penaltySettings(Actor.from(principal));
    }

    @PutMapping("/penalties/settings")
    public Dto.PenaltySettings savePenaltySettings(@AuthenticationPrincipal AppUserPrincipal principal,
                                                   @RequestBody Dto.PenaltySettings request) {
        return service.savePenaltySettings(Actor.from(principal), request);
    }

    @PostMapping("/penalties/run")
    public Dto.PenaltyResult runPenalties(@AuthenticationPrincipal AppUserPrincipal principal,
                                          @RequestParam(required = false) Integer year,
                                          @RequestParam(required = false) Integer month,
                                          @RequestParam(required = false) UUID siteId) {
        return service.runPenalties(Actor.from(principal), year, month, siteId);
    }

    @GetMapping("/company")
    public Dto.CompanyIdentity company(@AuthenticationPrincipal AppUserPrincipal principal) {
        return service.company(Actor.from(principal));
    }

    @GetMapping("/closing-check")
    public Dto.ClosingReport closingCheck(@AuthenticationPrincipal AppUserPrincipal principal,
                                          @RequestParam(required = false) Integer year,
                                          @RequestParam(required = false) Integer month) {
        return service.closingCheck(Actor.from(principal), year, month);
    }

    @GetMapping("/suppliers")
    public List<Dto.SupplierView> suppliers(@AuthenticationPrincipal AppUserPrincipal principal) {
        return service.suppliers(Actor.from(principal));
    }

    @PostMapping("/suppliers")
    public List<Dto.SupplierView> saveSupplier(@AuthenticationPrincipal AppUserPrincipal principal,
                                               @RequestBody Dto.SupplierRequest request) {
        return service.saveSupplier(Actor.from(principal), request);
    }

    @PutMapping("/suppliers/{id}")
    public List<Dto.SupplierView> updateSupplier(@AuthenticationPrincipal AppUserPrincipal principal,
                                                 @PathVariable UUID id,
                                                 @RequestBody Dto.SupplierRequest request) {
        return service.updateSupplier(Actor.from(principal), id, request);
    }

    @PostMapping("/suppliers/{id}/activate")
    public List<Dto.SupplierView> activateSupplier(@AuthenticationPrincipal AppUserPrincipal principal,
                                                   @PathVariable UUID id) {
        return service.activateSupplier(Actor.from(principal), id);
    }

    @DeleteMapping("/suppliers/{id}")
    public List<Dto.SupplierView> deactivateSupplier(@AuthenticationPrincipal AppUserPrincipal principal,
                                                     @PathVariable UUID id) {
        return service.deactivateSupplier(Actor.from(principal), id);
    }

    @GetMapping("/supplier-invoices")
    public List<Dto.SupplierInvoiceView> supplierInvoices(@AuthenticationPrincipal AppUserPrincipal principal,
                                                          @RequestParam(required = false)
                                                          @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                                          @RequestParam(required = false)
                                                          @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                                          @RequestParam(required = false) UUID supplierId) {
        return service.supplierInvoices(Actor.from(principal), from, to, supplierId);
    }

    @PostMapping("/supplier-invoices")
    public List<Dto.SupplierInvoiceView> createSupplierInvoice(@AuthenticationPrincipal AppUserPrincipal principal,
                                                               @RequestBody Dto.SupplierInvoiceRequest request) {
        return service.createSupplierInvoice(Actor.from(principal), request);
    }

    @PutMapping("/supplier-invoices/{id}")
    public List<Dto.SupplierInvoiceView> updateSupplierInvoice(@AuthenticationPrincipal AppUserPrincipal principal,
                                                               @PathVariable UUID id,
                                                               @RequestBody Dto.SupplierInvoiceRequest request) {
        return service.updateSupplierInvoice(Actor.from(principal), id, request);
    }

    @DeleteMapping("/supplier-invoices/{id}")
    public List<Dto.SupplierInvoiceView> deleteSupplierInvoice(@AuthenticationPrincipal AppUserPrincipal principal,
                                                               @PathVariable UUID id) {
        return service.deleteSupplierInvoice(Actor.from(principal), id);
    }

    @PostMapping("/supplier-invoices/{id}/payments")
    public List<Dto.SupplierInvoiceView> paySupplierInvoice(@AuthenticationPrincipal AppUserPrincipal principal,
                                                            @PathVariable UUID id,
                                                            @RequestBody Dto.SupplierPaymentRequest request) {
        return service.paySupplierInvoice(Actor.from(principal), id, request);
    }

    @GetMapping("/supplier-aging")
    public Dto.SupplierAgingReport supplierAging(@AuthenticationPrincipal AppUserPrincipal principal,
                                                 @RequestParam(required = false)
                                                 @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate asOf) {
        return service.supplierAging(Actor.from(principal), asOf);
    }

    @GetMapping("/expenses")
    public List<Dto.ExpenseView> expenses(@AuthenticationPrincipal AppUserPrincipal principal,
                                          @RequestParam(required = false)
                                          @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                          @RequestParam(required = false)
                                          @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                          @RequestParam(required = false) String category) {
        return service.expenses(Actor.from(principal), from, to, category);
    }

    @PostMapping("/expenses")
    public List<Dto.ExpenseView> createExpense(@AuthenticationPrincipal AppUserPrincipal principal,
                                               @RequestBody Dto.ExpenseRequest request) {
        return service.createExpense(Actor.from(principal), request);
    }

    @PutMapping("/expenses/{id}")
    public List<Dto.ExpenseView> updateExpense(@AuthenticationPrincipal AppUserPrincipal principal,
                                               @PathVariable UUID id,
                                               @RequestBody Dto.ExpenseRequest request) {
        return service.updateExpense(Actor.from(principal), id, request);
    }

    @DeleteMapping("/expenses/{id}")
    public List<Dto.ExpenseView> deleteExpense(@AuthenticationPrincipal AppUserPrincipal principal,
                                               @PathVariable UUID id) {
        return service.deleteExpense(Actor.from(principal), id);
    }

    @GetMapping("/assets")
    public List<Dto.AssetView> assets(@AuthenticationPrincipal AppUserPrincipal principal) {
        return service.assets(Actor.from(principal));
    }

    @PostMapping("/assets")
    public List<Dto.AssetView> createAsset(@AuthenticationPrincipal AppUserPrincipal principal,
                                           @RequestBody Dto.AssetRequest request) {
        return service.createAsset(Actor.from(principal), request);
    }

    @PutMapping("/assets/{id}")
    public List<Dto.AssetView> updateAsset(@AuthenticationPrincipal AppUserPrincipal principal,
                                           @PathVariable UUID id,
                                           @RequestBody Dto.AssetRequest request) {
        return service.updateAsset(Actor.from(principal), id, request);
    }

    @PostMapping("/assets/{id}/activate")
    public List<Dto.AssetView> activateAsset(@AuthenticationPrincipal AppUserPrincipal principal,
                                           @PathVariable UUID id) {
        return service.activateAsset(Actor.from(principal), id);
    }

    @DeleteMapping("/assets/{id}")
    public List<Dto.AssetView> deactivateAsset(@AuthenticationPrincipal AppUserPrincipal principal,
                                               @PathVariable UUID id) {
        return service.deactivateAsset(Actor.from(principal), id);
    }

    @GetMapping("/budget")
    public List<Dto.BudgetRow> budget(@AuthenticationPrincipal AppUserPrincipal principal,
                                      @RequestParam(required = false) Integer year) {
        return service.budget(Actor.from(principal), year);
    }

    @PutMapping("/budget")
    public List<Dto.BudgetRow> saveBudget(@AuthenticationPrincipal AppUserPrincipal principal,
                                          @RequestBody Dto.BudgetRequest request) {
        return service.saveBudget(Actor.from(principal), request);
    }

    @GetMapping("/entries")
    public List<Dto.ManualEntryView> entries(@AuthenticationPrincipal AppUserPrincipal principal,
                                             @RequestParam(required = false)
                                             @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                             @RequestParam(required = false)
                                             @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.entries(Actor.from(principal), from, to);
    }

    @DeleteMapping("/entries/{id}")
    public List<Dto.ManualEntryView> deleteEntry(@AuthenticationPrincipal AppUserPrincipal principal,
                                                 @PathVariable UUID id) {
        return service.deleteEntry(Actor.from(principal), id);
    }

    @PostMapping("/entries")
    public List<Dto.ManualEntryView> createEntry(@AuthenticationPrincipal AppUserPrincipal principal,
                                                 @RequestBody Dto.ManualEntryRequest request) {
        return service.createEntry(Actor.from(principal), request);
    }
}
