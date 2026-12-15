package cd.regideso.goma.web;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Objets d'échange de l'API (JSON). Les vues sont déjà calculées côté serveur :
 * le navigateur n'envoie jamais un montant ni un statut, seulement une intention.
 */
public final class Dto {

    private Dto() {
    }

    // --- Authentification -------------------------------------------------

    public record LoginRequest(String username, String password, String totp) {
    }

    public record SessionUser(
            UUID id,
            String username,
            String fullName,
            String email,
            String role,
            UUID siteId,
            String siteCode,
            String siteName,
            boolean canBill,
            boolean canCollect,
            boolean canManage,
            boolean mustChangePassword,
            boolean totpEnabled,
            int idleMinutes
    ) {
    }

    public record ChangePasswordRequest(String currentPassword, String newPassword) {
    }

    /** @param app application d'origine (« accounting ») pour le lien du courriel */
    public record ForgotPasswordRequest(String login, String app) {
    }

    /** Réinitialisation par lien (token) ou par le code à six chiffres reçu par courriel. */
    public record ResetPasswordRequest(String token, String login, String code, String newPassword) {
    }

    public record TotpSetup(String secret, String otpauthUri) {
    }

    public record TotpCode(String code) {
    }

    public record PasswordConfirm(String password) {
    }

    // --- Sites ------------------------------------------------------------

    public record SiteView(
            UUID id,
            String code,
            String name,
            String address,
            String phone,
            boolean active,
            long subscribers
    ) {
    }

    public record SiteRequest(String code, String name, String address, String phone, Boolean active) {
    }

    // --- Abonnés ----------------------------------------------------------

    public record SubscriberRequest(
            String reference,
            String fullName,
            String phone,
            String address,
            String category,
            UUID siteId,
            String meterSerial,
            BigDecimal initialIndex,
            String status,
            String notes,
            String quartier,
            String commune,
            String meterCaliber,
            String payerType
    ) {
        /** Recopie la demande en normalisant les valeurs facultatives. */
        public SubscriberRequest withReference(String reference) {
            return new SubscriberRequest(reference, fullName, phone, address,
                    category == null ? "MENAGE" : category.toUpperCase(), siteId, meterSerial,
                    initialIndex, status, notes, quartier, commune, meterCaliber,
                    payerType == null ? "PRIVE" : payerType.toUpperCase());
        }
    }

    public record SubscriberView(
            UUID id,
            String reference,
            String fullName,
            String phone,
            String address,
            String notes,
            String quartier,
            String commune,
            String category,
            String payerType,
            String status,
            UUID siteId,
            String siteCode,
            String siteName,
            String meterSerial,
            String meterCaliber,
            BigDecimal initialIndex,
            BigDecimal lastIndex,
            String lastPeriod,
            BigDecimal balance,
            Instant createdAt
    ) {
    }

    public record SubscriberDetail(
            SubscriberView subscriber,
            List<ReadingView> readings,
            List<InvoiceView> invoices
    ) {
    }

    public record Page<T>(List<T> items, long total) {
    }

    // --- Relevés ----------------------------------------------------------

    public record ReadingRequest(
            UUID subscriberId,
            BigDecimal currentIndex,
            LocalDate readOn,
            Integer periodYear,
            Integer periodMonth,
            String source
    ) {
    }

    public record ReadingView(
            UUID id,
            UUID subscriberId,
            String subscriberReference,
            String subscriberName,
            UUID siteId,
            String siteCode,
            int periodYear,
            int periodMonth,
            BigDecimal previousIndex,
            BigDecimal currentIndex,
            BigDecimal volume,
            LocalDate readOn,
            String readBy,
            String source,
            boolean billed
    ) {
    }

    // --- Collecte hebdomadaire des bornes fontaines -----------------------

    public record BorneWeeklyCollecteView(
            UUID id,
            UUID subscriberId,
            String subscriberReference,
            String subscriberName,
            int periodYear,
            int periodMonth,
            int week,
            BigDecimal currentIndex,
            LocalDate collectedOn,
            String collectedBy
    ) {
    }

    public record BorneWeeklyCollecteRequest(
            UUID subscriberId,
            int periodYear,
            int periodMonth,
            int week,
            BigDecimal currentIndex,
            LocalDate collectedOn
    ) {
    }

    // --- Collecte journalière des bornes fontaines -----------------------

    public record BorneDailyCollecteView(
            UUID id,
            UUID subscriberId,
            String subscriberReference,
            String subscriberName,
            LocalDate collectDate,
            BigDecimal previousIndex,
            BigDecimal currentIndex,
            BigDecimal volume,
            String notes,
            String collectedBy
    ) {
    }

    public record BorneDailyCollecteRequest(
            UUID subscriberId,
            LocalDate collectDate,
            BigDecimal currentIndex,
            BigDecimal previousIndex
    ) {
    }

    /** Abonné relevé au guichet mais pas encore relevé pour la période. */
    public record PendingReading(
            UUID subscriberId,
            String reference,
            String fullName,
            String siteCode,
            String category,
            BigDecimal lastIndex,
            String lastPeriod
    ) {
    }

    // --- Factures ---------------------------------------------------------

    public record InvoiceLineView(
            String label,
            BigDecimal quantity,
            BigDecimal unitPrice,
            BigDecimal amount
    ) {
    }

    public record InvoiceView(
            UUID id,
            String number,
            UUID subscriberId,
            String subscriberReference,
            String subscriberName,
            String subscriberPhone,
            UUID siteId,
            String siteCode,
            String siteName,
            int periodYear,
            int periodMonth,
            BigDecimal volume,
            BigDecimal amountWater,
            BigDecimal amountFixed,
            BigDecimal amountVat,
            BigDecimal total,
            BigDecimal paidAmount,
            BigDecimal balance,
            String status,
            LocalDate issuedOn,
            LocalDate dueOn,
            List<InvoiceLineView> lines
    ) {
    }

    public record BillingRequest(Integer year, Integer month, UUID siteId) {
    }

    public record BillingResult(
            int issued,
            int skipped,
            int withoutReading,
            BigDecimal total,
            String period,
            List<String> messages
    ) {
    }

    // --- Encaissements ----------------------------------------------------

    public record PaymentRequest(
            UUID invoiceId,
            BigDecimal amount,
            String method,
            String payerName,
            String idempotencyKey
    ) {
    }

    public record ReceiptView(
            UUID paymentId,
            String receiptNumber,
            String invoiceNumber,
            String subscriberName,
            String subscriberReference,
            String siteName,
            String method,
            String payerName,
            String cashierName,
            Instant paidAt,
            LocalDate businessDate,
            BigDecimal amount,
            BigDecimal invoiceTotal,
            BigDecimal paidAmount,
            BigDecimal balance
    ) {
    }

    public record PaymentView(
            UUID id,
            String receiptNumber,
            String invoiceNumber,
            String subscriberName,
            String subscriberReference,
            String method,
            BigDecimal amount,
            Instant paidAt,
            String cashierName,
            boolean cancelled
    ) {
    }

    public record DailyReport(
            LocalDate businessDate,
            UUID siteId,
            String siteName,
            BigDecimal total,
            int count,
            List<MethodTotal> byMethod,
            List<PaymentView> payments,
            CashSessionView session
    ) {
    }

    public record MethodTotal(String method, BigDecimal amount, int count) {
    }

    public record CashSessionView(
            UUID id,
            UUID siteId,
            String siteCode,
            String siteName,
            LocalDate businessDate,
            BigDecimal expected,
            BigDecimal counted,
            BigDecimal variance,
            boolean closed,
            String closedBy,
            Instant closedAt,
            String note
    ) {
    }

    public record CloseCashRequest(BigDecimal countedAmount, String note) {
    }

    // --- Tableau de bord et rapports --------------------------------------

    public record SiteStat(
            UUID siteId,
            String code,
            String name,
            long subscribers,
            BigDecimal outstanding,
            BigDecimal collectedMonth
    ) {
    }

    public record MonthlyPoint(String period, BigDecimal billed, BigDecimal collected) {
    }

    public record Dashboard(
            String period,
            LocalDate today,
            long subscribers,
            long activeSubscribers,
            long unpaidInvoices,
            BigDecimal outstanding,
            BigDecimal collectedToday,
            BigDecimal collectedMonth,
            int readingsMonth,
            int pendingReadings,
            List<SiteStat> sites,
            List<MonthlyPoint> trend
    ) {
    }

    public record PeriodReport(
            int year,
            int month,
            BigDecimal billed,
            BigDecimal collected,
            BigDecimal outstanding,
            int invoices,
            int paidInvoices,
            List<SiteStat> sites
    ) {
    }

    public record ArrearsRow(
            UUID subscriberId,
            String reference,
            String fullName,
            String siteCode,
            String phone,
            BigDecimal balance,
            int unpaidInvoices,
            int oldestDays
    ) {
    }

    // --- Tarifs -----------------------------------------------------------

    public record BandView(BigDecimal fromM3, BigDecimal toM3, BigDecimal pricePerM3) {
    }

    public record TariffView(
            UUID id,
            String code,
            String label,
            String category,
            LocalDate effectiveFrom,
            BigDecimal fixedFee,
            BigDecimal vatRate,
            String currency,
            boolean active,
            List<BandView> bands
    ) {
    }

    public record TariffRequest(
            String code,
            String label,
            String category,
            LocalDate effectiveFrom,
            BigDecimal fixedFee,
            BigDecimal vatRate,
            List<BandView> bands
    ) {
    }

    // --- Utilisateurs et journal ------------------------------------------

    public record UserView(
            UUID id,
            String username,
            String fullName,
            String email,
            String role,
            UUID siteId,
            String siteCode,
            String siteName,
            boolean active,
            boolean mustChangePassword,
            boolean totpEnabled,
            boolean locked,
            Instant lockedUntil,
            Instant lastLoginAt
    ) {
    }

    public record UserRequest(
            String username,
            String fullName,
            String email,
            String role,
            UUID siteId,
            String password,
            Boolean active
    ) {
    }

    public record AuditView(
            long id,
            Instant at,
            String actorName,
            String action,
            String entity,
            String entityId,
            String detail,
            String ip
    ) {
    }

    /** Page du journal d'audit : lignes filtrées et total correspondant. */
    public record AuditPage(
            List<AuditView> rows,
            long total
    ) {
    }

    public record LoginAttemptView(
            long id,
            Instant at,
            String username,
            String ip,
            boolean success,
            String reason
    ) {
    }

    public record MailEntry(
            long id,
            Instant at,
            String recipient,
            String subject,
            String status,
            String error
    ) {
    }

    public record MailStatus(
            boolean configured,
            String host,
            int port,
            boolean ssl,
            String username,
            String from,
            String fromName,
            boolean hasPassword,
            boolean storedInApp,
            List<MailEntry> recent
    ) {
    }

    /** Réglages du compte expéditeur. Un mot de passe vide conserve l'existant. */
    public record MailSettingsRequest(
            String host,
            Integer port,
            Boolean ssl,
            String username,
            String password,
            String from,
            String fromName
    ) {
    }

    // --- Comptabilité -----------------------------------------------------

    public record AgingRow(
            UUID subscriberId,
            String reference,
            String fullName,
            String siteCode,
            String quartier,
            BigDecimal balance,
            int unpaidInvoices,
            int oldestDays,
            BigDecimal d0,
            BigDecimal d30,
            BigDecimal d60,
            BigDecimal d90,
            BigDecimal d180
    ) {
    }

    public record QuartierStat(String quartier, BigDecimal balance, long subscribers) {
    }

    public record AgingReport(
            LocalDate asOf,
            BigDecimal total,
            long subscribers,
            List<AgingRow> rows,
            List<QuartierStat> byQuartier
    ) {
    }

    public record JournalEntry(
            LocalDate date,
            String journal,
            String document,
            String account,
            String accountLabel,
            String label,
            BigDecimal debit,
            BigDecimal credit
    ) {
    }

    public record JournalReport(
            LocalDate from,
            LocalDate to,
            BigDecimal totalDebit,
            BigDecimal totalCredit,
            List<JournalEntry> entries
    ) {
    }

    public record CategoryStat(
            String category,
            BigDecimal volume,
            BigDecimal water,
            BigDecimal fixed,
            BigDecimal vat,
            BigDecimal total,
            int invoices
    ) {
    }

    public record SiteAccountingStat(
            UUID siteId,
            String code,
            String name,
            BigDecimal invoiced,
            BigDecimal vat,
            BigDecimal collected
    ) {
    }

    public record AccountingSummary(
            int year,
            int month,
            BigDecimal invoiced,
            BigDecimal taxable,
            BigDecimal vat,
            int invoices,
            List<CategoryStat> byCategory,
            List<SiteAccountingStat> bySite
    ) {
    }

    public record AccountingPeriod(
            int year,
            int month,
            boolean closed,
            Instant closedAt,
            String closedBy,
            String note
    ) {
    }

    public record Deposit(
            UUID id,
            UUID siteId,
            String siteCode,
            LocalDate businessDate,
            BigDecimal amount,
            String reference,
            String bank,
            String depositedBy,
            Instant depositedAt
    ) {
    }

    public record DepositRequest(
            UUID siteId,
            LocalDate businessDate,
            BigDecimal amount,
            String reference,
            String bank
    ) {
    }

    public record ChargeItem(
            UUID id,
            String code,
            String label,
            String kind,
            BigDecimal defaultAmount,
            BigDecimal vatRate,
            boolean active
    ) {
    }

    public record ChargeRequest(
            String code,
            String label,
            String kind,
            BigDecimal defaultAmount,
            BigDecimal vatRate
    ) {
    }

    public record MeterRental(String caliber, BigDecimal monthlyAmount, BigDecimal vatRate, boolean active) {
    }

    public record PenaltySettings(BigDecimal rate, int graceDays) {
    }

    public record PenaltyResult(int applied, BigDecimal total, String period) {
    }

    public record ExpenseCategoryStat(String category, BigDecimal amount) {
    }

    /**
     * Poste de trésorerie à la date d'arrêté : encaissements par mode (ESPECES nettes
     * des versements, BANQUE, MOBILE_MONEY) et total des versements déjà déposés.
     */
    public record CashBucket(String key, BigDecimal amount) {
    }

    public record AccountingOverview(
            int year,
            int month,
            BigDecimal revenue,
            BigDecimal expenses,
            BigDecimal result,
            BigDecimal receivables,
            BigDecimal cash,
            BigDecimal vatDue,
            BigDecimal volume,
            BigDecimal costPerM3,
            BigDecimal collectionRate,
            BigDecimal budgetExpenses,
            BigDecimal budgetActual,
            long activeSubscribers,
            List<ExpenseCategoryStat> expensesByCategory,
            List<MonthlyPoint> trend,
            List<CashBucket> cashBuckets
    ) {
    }

    public record TrialBalanceRow(
            String account,
            String label,
            int accountClass,
            BigDecimal debit,
            BigDecimal credit,
            BigDecimal balance
    ) {
    }

    public record TrialBalanceReport(
            LocalDate from,
            LocalDate to,
            BigDecimal totalDebit,
            BigDecimal totalCredit,
            List<TrialBalanceRow> rows
    ) {
    }

    public record StatementLine(String account, String label, BigDecimal amount) {
    }

    public record FinancialStatements(
            int year,
            int month,
            BigDecimal revenue,
            BigDecimal expenses,
            BigDecimal result,
            List<StatementLine> revenueLines,
            List<StatementLine> expenseLines,
            BigDecimal totalAssets,
            BigDecimal totalLiabilities,
            List<StatementLine> assetLines,
            List<StatementLine> liabilityLines
    ) {
    }

    public record VatReport(
            int year,
            int month,
            BigDecimal base,
            BigDecimal collected,
            BigDecimal deductible,
            BigDecimal due,
            int invoices
    ) {
    }

    public record ExpenseView(
            UUID id,
            LocalDate businessDate,
            String accountCode,
            String accountLabel,
            String supplier,
            String label,
            String category,
            BigDecimal amountHt,
            BigDecimal vatAmount,
            BigDecimal total,
            String reference,
            boolean paid,
            String paidFrom
    ) {
    }

    public record ExpenseRequest(
            LocalDate businessDate,
            String accountCode,
            String supplier,
            String label,
            String category,
            BigDecimal amountHt,
            BigDecimal vatAmount,
            String reference,
            Boolean paid,
            String paidFrom
    ) {
    }

    public record SupplierView(
            UUID id,
            String code,
            String name,
            String taxId,
            String phone,
            String address,
            String category,
            boolean active,
            BigDecimal payable,
            int openInvoices
    ) {
    }

    public record SupplierRequest(
            String code,
            String name,
            String taxId,
            String phone,
            String address,
            String category,
            Boolean active
    ) {
    }

    public record SupplierInvoiceView(
            UUID id,
            UUID supplierId,
            String supplierCode,
            String supplierName,
            String number,
            LocalDate invoiceDate,
            LocalDate dueDate,
            String accountCode,
            String accountLabel,
            String label,
            BigDecimal amountHt,
            BigDecimal vatAmount,
            BigDecimal total,
            BigDecimal paidAmount,
            BigDecimal balance,
            String status,
            int overdueDays,
            String reference
    ) {
    }

    public record SupplierInvoiceRequest(
            UUID supplierId,
            String number,
            LocalDate invoiceDate,
            LocalDate dueDate,
            String accountCode,
            String label,
            BigDecimal amountHt,
            BigDecimal vatAmount,
            String reference
    ) {
    }

    public record SupplierPaymentRequest(
            LocalDate businessDate,
            BigDecimal amount,
            String method,
            String reference
    ) {
    }

    public record SupplierAgingRow(
            UUID supplierId,
            String code,
            String name,
            BigDecimal balance,
            int openInvoices,
            int oldestDays,
            BigDecimal d0,
            BigDecimal d30,
            BigDecimal d60,
            BigDecimal d90,
            BigDecimal d180
    ) {
    }

    public record SupplierAgingReport(
            LocalDate asOf,
            BigDecimal total,
            BigDecimal overdue,
            List<SupplierAgingRow> rows
    ) {
    }

    public record CompanyIdentity(
            String legalName,
            String shortName,
            String rccm,
            String idNat,
            String taxCenter,
            String address,
            String phone,
            String email,
            String province
    ) {
    }

    public record ClosingCheck(
            String key,
            boolean ok,
            boolean blocking,
            long count,
            BigDecimal amount
    ) {
    }

    public record ClosingReport(
            int year,
            int month,
            boolean closed,
            boolean ready,
            List<ClosingCheck> checks
    ) {
    }

    public record AssetView(
            UUID id,
            String code,
            String label,
            String category,
            UUID siteId,
            String siteCode,
            LocalDate acquiredOn,
            BigDecimal cost,
            BigDecimal residualValue,
            int usefulLifeYears,
            String accountCode,
            BigDecimal annualDepreciation,
            BigDecimal accumulatedDepreciation,
            BigDecimal netValue,
            boolean active
    ) {
    }

    public record AssetRequest(
            String code,
            String label,
            String category,
            UUID siteId,
            LocalDate acquiredOn,
            BigDecimal cost,
            BigDecimal residualValue,
            Integer usefulLifeYears,
            String accountCode,
            Boolean active
    ) {
    }

    public record BudgetRow(
            int year,
            String accountCode,
            String label,
            BigDecimal annualAmount,
            BigDecimal actual,
            BigDecimal variance
    ) {
    }

    public record BudgetLine(String accountCode, BigDecimal annualAmount) {
    }

    public record BudgetRequest(Integer year, List<BudgetLine> lines) {
    }

    public record ManualEntryLine(String accountCode, String label, BigDecimal debit, BigDecimal credit) {
    }

    public record ManualEntryRequest(
            LocalDate businessDate,
            String journal,
            String document,
            String label,
            List<ManualEntryLine> lines
    ) {
    }

    public record ManualEntryView(
            UUID id,
            LocalDate businessDate,
            String journal,
            String document,
            String label,
            String createdBy,
            Instant createdAt,
            BigDecimal total,
            List<ManualEntryLine> lines
    ) {
    }

    public record AccountView(String code, String label, int accountClass, String nature, String normalSide) {
    }

    public record ClosePeriodRequest(Integer year, Integer month, String note) {
    }

    // --- Collaboration ----------------------------------------------------

    public record ApprovalView(
            UUID id,
            String title,
            String detail,
            UUID createdBy,
            String createdByName,
            String createdByRole,
            String status,
            Instant createdAt,
            String decidedByName,
            Instant decidedAt,
            String decisionNote,
            boolean canDecide
    ) {
    }

    public record ApprovalRequest(String title, String detail) {
    }

    public record ApprovalDecision(Boolean approved, String note) {
    }

    public record ContactView(UUID id, String username, String fullName, String role, String siteName) {
    }

    public record MessageView(
            UUID id,
            UUID senderId,
            String senderName,
            UUID recipientId,
            String recipientName,
            String body,
            Instant sentAt,
            boolean read,
            boolean mine
    ) {
    }

    public record MessageRequest(UUID toUserId, String body) {
    }

    public record NotificationView(long id, String kind, String text, Instant createdAt, boolean read) {
    }

    public record CollaborationSummary(int pendingApprovals, int unreadMessages, int unreadNotifications) {
    }

    /**
     * Résultat de la recherche globale : `kind` désigne la famille de la
     * fiche, `tab` l'onglet comptable où la consulter.
     */
    public record SearchHit(
            String kind,
            String id,
            String title,
            String subtitle,
            String status,
            BigDecimal amount,
            LocalDate date,
            String tab
    ) {
    }

}
