package cd.regideso.goma.service;

import cd.regideso.goma.domain.Role;
import cd.regideso.goma.security.Actor;
import cd.regideso.goma.web.ApiException;
import cd.regideso.goma.web.Dto.AccountingOverview;
import cd.regideso.goma.web.Dto.AccountingPeriod;
import cd.regideso.goma.web.Dto.AccountingSummary;
import cd.regideso.goma.web.Dto.AccountView;
import cd.regideso.goma.web.Dto.AgingReport;
import cd.regideso.goma.web.Dto.CashBucket;
import cd.regideso.goma.web.Dto.AgingRow;
import cd.regideso.goma.web.Dto.AssetRequest;
import cd.regideso.goma.web.Dto.AssetView;
import cd.regideso.goma.web.Dto.BudgetRequest;
import cd.regideso.goma.web.Dto.BudgetRow;
import cd.regideso.goma.web.Dto.CategoryStat;
import cd.regideso.goma.web.Dto.ChargeItem;
import cd.regideso.goma.web.Dto.ChargeRequest;
import cd.regideso.goma.web.Dto.Deposit;
import cd.regideso.goma.web.Dto.DepositRequest;
import cd.regideso.goma.web.Dto.ExpenseCategoryStat;
import cd.regideso.goma.web.Dto.ExpenseRequest;
import cd.regideso.goma.web.Dto.ExpenseView;
import cd.regideso.goma.web.Dto.FinancialStatements;
import cd.regideso.goma.web.Dto.JournalEntry;
import cd.regideso.goma.web.Dto.JournalReport;
import cd.regideso.goma.web.Dto.ManualEntryLine;
import cd.regideso.goma.web.Dto.ManualEntryRequest;
import cd.regideso.goma.web.Dto.ManualEntryView;
import cd.regideso.goma.web.Dto.MeterRental;
import cd.regideso.goma.web.Dto.MonthlyPoint;
import cd.regideso.goma.web.Dto.PenaltyResult;
import cd.regideso.goma.web.Dto.PenaltySettings;
import cd.regideso.goma.web.Dto.QuartierStat;
import cd.regideso.goma.web.Dto.SiteAccountingStat;
import cd.regideso.goma.web.Dto.ClosingCheck;
import cd.regideso.goma.web.Dto.ClosingReport;
import cd.regideso.goma.web.Dto.CompanyIdentity;
import cd.regideso.goma.web.Dto.StatementLine;
import cd.regideso.goma.web.Dto.SupplierAgingReport;
import cd.regideso.goma.web.Dto.SupplierAgingRow;
import cd.regideso.goma.web.Dto.SupplierInvoiceRequest;
import cd.regideso.goma.web.Dto.SupplierInvoiceView;
import cd.regideso.goma.web.Dto.SupplierPaymentRequest;
import cd.regideso.goma.web.Dto.SupplierRequest;
import cd.regideso.goma.web.Dto.SupplierView;
import cd.regideso.goma.web.Dto.TrialBalanceReport;
import cd.regideso.goma.web.Dto.TrialBalanceRow;
import cd.regideso.goma.web.Dto.VatReport;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Comptabilité générale du service d'eau.
 *
 * Les écritures de facturation ne sont pas dupliquées : elles sont dérivées à
 * la lecture des factures, encaissements, pénalités, dépenses et versements.
 * Seules les écritures diverses, les immobilisations, le budget et les
 * paramètres sont stockés. Le journal, la balance et les états financiers
 * restent ainsi toujours d'accord avec l'exploitation, sans traitement de
 * synchronisation à maintenir.
 */
@Service
public class AccountingService {

    private static final BigDecimal HUNDRED = new BigDecimal("100");
    private static final DateTimeFormatter MONTH_KEY = DateTimeFormatter.ofPattern("yyyy-MM");
    private static final String CASH = "5710";
    private static final String BANK = "5210";
    private static final String RECEIVABLE = "4110";
    private static final String SUPPLIER = "4010";
    private static final String VAT_COLLECTED = "4421";
    private static final String VAT_DEDUCTIBLE = "4422";
    private static final String WATER_SALES = "7010";
    private static final String OTHER_SALES = "7060";
    private static final java.util.Set<String> STANDARD_EXPENSE_CATEGORIES = java.util.Set.of(
            "PRODUITS", "ENERGIE", "ENTRETIEN", "PERSONNEL", "LOCATION", "TRANSPORT",
            "IMPOTS", "FINANCIER", "ADMINISTRATIF", "AUTRE");
    private static final String PENALTY_INCOME = "7714";
    private static final String DEPRECIATION_EXPENSE = "6810";
    private static final String DEPRECIATION_ACCOUNT = "2810";

    /** Ligne brute avant affectation du libellé de compte. */
    private record Raw(LocalDate date, String journal, String document, String account,
                       String label, BigDecimal debit, BigDecimal credit) {
    }

    private final JdbcTemplate jdbc;
    private final AuditService audit;
    private final Clock clock;

    public AccountingService(JdbcTemplate jdbc, AuditService audit, Clock clock) {
        this.jdbc = jdbc;
        this.audit = audit;
        this.clock = clock;
    }

    // --- Contrôles d'accès et de période ---------------------------------

    private void requireAccounting(Actor actor) {
        Role role = actor.role();
        if (role != Role.ADMIN && role != Role.DIRECTEUR && role != Role.FINANCE && role != Role.COORDINATEUR_FINANCE
                && role != Role.CHEF_RECETTES && role != Role.CHEF_AGENCE) {
            throw ApiException.forbidden("auth.forbidden");
        }
    }

    private void requireAccountant(Actor actor) {
        Role role = actor.role();
        if (role != Role.ADMIN && role != Role.DIRECTEUR && role != Role.FINANCE && role != Role.COORDINATEUR_FINANCE
                && role != Role.CHEF_RECETTES) {
            throw ApiException.forbidden("auth.forbidden");
        }
    }

    /** Appelé par la facturation : un mois clôturé n'accepte plus de facture. */
    public void requireOpenPeriod(int year, int month) {
        Boolean closed = jdbc.queryForObject("""
                        select exists (select 1 from accounting_period
                                       where period_year = ? and period_month = ?)
                        """, Boolean.class, year, month);
        if (Boolean.TRUE.equals(closed)) {
            throw ApiException.conflict("accounting.periodClosed",
                    "Le mois " + year + "-" + month + " est clôturé");
        }
    }

    // --- Balance âgée ----------------------------------------------------

    public AgingReport aging(Actor actor, LocalDate asOf, UUID requestedSite) {
        requireAccounting(actor);
        UUID site = actor.siteFilter(requestedSite);
        LocalDate date = asOf == null ? LocalDate.now(clock) : asOf;

        List<AgingRow> rows = jdbc.query("""
                        with receivable as (
                            select i.subscriber_id, (i.total - i.paid_amount) as amount,
                                   (?::date - i.issued_on) as age, i.site_id, true as invoice_row
                            from invoice i
                            where i.status in ('IMPAYEE', 'PARTIELLE') and i.total > i.paid_amount
                            union all
                            select p.subscriber_id, p.amount,
                                   (?::date - p.applied_at::date) as age, p.site_id, false
                            from accounting_penalty p
                        )
                        select s.id, s.reference, s.full_name, st.code as site_code, s.quartier,
                               sum(r.amount) as balance,
                               count(*) filter (where r.invoice_row) as unpaid_invoices,
                               coalesce(max(r.age), 0) as oldest_days,
                               coalesce(sum(r.amount) filter (where r.age <= 30), 0) as d0,
                               coalesce(sum(r.amount) filter (where r.age between 31 and 60), 0) as d30,
                               coalesce(sum(r.amount) filter (where r.age between 61 and 90), 0) as d60,
                               coalesce(sum(r.amount) filter (where r.age between 91 and 180), 0) as d90,
                               coalesce(sum(r.amount) filter (where r.age > 180), 0) as d180
                        from receivable r
                        join subscriber s on s.id = r.subscriber_id
                        join service_site st on st.id = s.site_id
                        where (?::uuid is null or r.site_id = ?::uuid)
                        group by s.id, s.reference, s.full_name, st.code, s.quartier
                        having sum(r.amount) > 0
                        order by balance desc
                        """,
                (rs, i) -> new AgingRow(
                        rs.getObject("id", UUID.class),
                        rs.getString("reference"),
                        rs.getString("full_name"),
                        rs.getString("site_code"),
                        rs.getString("quartier"),
                        money(rs.getBigDecimal("balance")),
                        rs.getInt("unpaid_invoices"),
                        rs.getInt("oldest_days"),
                        money(rs.getBigDecimal("d0")),
                        money(rs.getBigDecimal("d30")),
                        money(rs.getBigDecimal("d60")),
                        money(rs.getBigDecimal("d90")),
                        money(rs.getBigDecimal("d180"))),
                date, date, site, site);

        List<QuartierStat> byQuartier = jdbc.query("""
                        with receivable as (
                            select i.subscriber_id, (i.total - i.paid_amount) as amount
                            from invoice i
                            where i.status in ('IMPAYEE', 'PARTIELLE') and i.total > i.paid_amount
                            union all
                            select p.subscriber_id, p.amount from accounting_penalty p
                        )
                        select coalesce(nullif(trim(s.quartier), ''), 'Non renseigné') as quartier,
                               sum(r.amount) as balance, count(distinct s.id) as subscribers
                        from receivable r
                        join subscriber s on s.id = r.subscriber_id
                        where (?::uuid is null or s.site_id = ?::uuid)
                        group by 1
                        having sum(r.amount) > 0
                        order by balance desc
                        """,
                (rs, i) -> new QuartierStat(rs.getString("quartier"),
                        money(rs.getBigDecimal("balance")), rs.getLong("subscribers")),
                site, site);

        BigDecimal total = rows.stream().map(AgingRow::balance).reduce(BigDecimal.ZERO, BigDecimal::add);

        return new AgingReport(date, money(total), rows.size(), rows, byQuartier);
    }

    // --- Journaux et balance ---------------------------------------------

    public JournalReport journal(Actor actor, LocalDate from, LocalDate to, UUID requestedSite) {
        requireAccounting(actor);
        LocalDate start = from == null ? YearMonth.now(clock).atDay(1) : from;
        LocalDate end = to == null ? LocalDate.now(clock) : to;
        if (end.isBefore(start)) {
            throw ApiException.badRequest("accounting.badRange", "Plage de dates invalide");
        }
        UUID site = actor.siteFilter(requestedSite);

        Map<String, String> labels = accountLabels();
        List<Raw> raw = rawEntries(site, start, end);

        List<JournalEntry> entries = new ArrayList<>();
        BigDecimal debit = BigDecimal.ZERO;
        BigDecimal credit = BigDecimal.ZERO;
        for (Raw row : raw) {
            entries.add(new JournalEntry(row.date(), row.journal(), row.document(), row.account(),
                    labels.getOrDefault(row.account(), row.account()), row.label(),
                    money(row.debit()), money(row.credit())));
            debit = debit.add(row.debit());
            credit = credit.add(row.credit());
        }
        return new JournalReport(start, end, money(debit), money(credit), entries);
    }

    public TrialBalanceReport trialBalance(Actor actor, LocalDate from, LocalDate to, UUID requestedSite) {
        requireAccounting(actor);
        LocalDate start = from == null ? YearMonth.now(clock).atDay(1) : from;
        LocalDate end = to == null ? LocalDate.now(clock) : to;
        UUID site = actor.siteFilter(requestedSite);

        List<TrialBalanceRow> rows = trialBalanceRows(site, start, end);
        BigDecimal debit = rows.stream().map(TrialBalanceRow::debit).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal credit = rows.stream().map(TrialBalanceRow::credit).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new TrialBalanceReport(start, end, money(debit), money(credit), rows);
    }

    public List<AccountView> accounts(Actor actor) {
        requireAccounting(actor);
        return jdbc.query("select code, label, class, nature, normal_side from accounting_account order by code",
                (rs, i) -> new AccountView(rs.getString("code"), rs.getString("label"),
                        rs.getInt("class"), rs.getString("nature"), rs.getString("normal_side")));
    }

    private List<TrialBalanceRow> trialBalanceRows(UUID site, LocalDate from, LocalDate to) {
        Map<String, String> labels = accountLabels();
        Map<String, Integer> classes = new LinkedHashMap<>();
        jdbc.query("select code, class from accounting_account order by code", rs -> {
            classes.put(rs.getString("code"), rs.getInt("class"));
        });

        Map<String, BigDecimal[]> totals = new LinkedHashMap<>();
        for (Raw row : rawEntries(site, from, to)) {
            BigDecimal[] pair = totals.computeIfAbsent(row.account(), key -> new BigDecimal[]{BigDecimal.ZERO, BigDecimal.ZERO});
            pair[0] = pair[0].add(row.debit());
            pair[1] = pair[1].add(row.credit());
        }

        List<TrialBalanceRow> rows = new ArrayList<>();
        totals.forEach((account, pair) -> {
            rows.add(new TrialBalanceRow(account, labels.getOrDefault(account, account),
                    classes.getOrDefault(account, 0), money(pair[0]), money(pair[1]),
                    money(pair[0].subtract(pair[1]))));
        });
        rows.sort(Comparator.comparing(TrialBalanceRow::account));
        return rows;
    }

    // --- Notes de synthèse ------------------------------------------------

    public AccountingSummary summary(Actor actor, Integer year, Integer month, UUID requestedSite) {
        requireAccounting(actor);
        LocalDate today = LocalDate.now(clock);
        int y = year == null ? today.getYear() : year;
        int m = month == null ? today.getMonthValue() : month;
        if (m < 1 || m > 12) {
            throw ApiException.badRequest("report.badPeriod", "Période invalide");
        }
        UUID site = actor.siteFilter(requestedSite);

        BigDecimal invoiced = amount("""
                select coalesce(sum(total), 0) from invoice
                where period_year = ? and period_month = ? and status <> 'ANNULEE'
                  and (?::uuid is null or site_id = ?::uuid)
                """, y, m, site, site);
        BigDecimal taxable = amount("""
                select coalesce(sum(amount_water + amount_fixed), 0) from invoice
                where period_year = ? and period_month = ? and status <> 'ANNULEE'
                  and (?::uuid is null or site_id = ?::uuid)
                """, y, m, site, site);
        BigDecimal vat = amount("""
                select coalesce(sum(amount_vat), 0) from invoice
                where period_year = ? and period_month = ? and status <> 'ANNULEE'
                  and (?::uuid is null or site_id = ?::uuid)
                """, y, m, site, site);
        int count = (int) count("""
                select count(*) from invoice
                where period_year = ? and period_month = ? and status <> 'ANNULEE'
                  and (?::uuid is null or site_id = ?::uuid)
                """, y, m, site, site);

        List<CategoryStat> byCategory = jdbc.query("""
                        select s.category, coalesce(sum(i.volume), 0) volume,
                               coalesce(sum(i.amount_water), 0) water,
                               coalesce(sum(i.amount_fixed), 0) fixed,
                               coalesce(sum(i.amount_vat), 0) vat,
                               coalesce(sum(i.total), 0) total,
                               count(*) invoices
                        from invoice i join subscriber s on s.id = i.subscriber_id
                        where i.period_year = ? and i.period_month = ? and i.status <> 'ANNULEE'
                          and (?::uuid is null or i.site_id = ?::uuid)
                        group by s.category order by s.category
                        """,
                (rs, i) -> new CategoryStat(rs.getString("category"),
                        money(rs.getBigDecimal("volume")), money(rs.getBigDecimal("water")),
                        money(rs.getBigDecimal("fixed")), money(rs.getBigDecimal("vat")),
                        money(rs.getBigDecimal("total")), rs.getInt("invoices")),
                y, m, site, site);

        List<SiteAccountingStat> bySite = jdbc.query("""
                        select st.id, st.code, st.name,
                               coalesce(sum(i.total), 0) invoiced,
                               coalesce(sum(i.amount_vat), 0) vat,
                               coalesce((select sum(p.amount) from payment p
                                         where p.site_id = st.id and p.cancelled_at is null
                                           and extract(year from p.business_date) = ?
                                           and extract(month from p.business_date) = ?), 0) collected
                        from service_site st
                        left join invoice i on i.site_id = st.id
                             and i.period_year = ? and i.period_month = ? and i.status <> 'ANNULEE'
                        where (?::uuid is null or st.id = ?::uuid)
                        group by st.id, st.code, st.name order by st.code
                        """,
                (rs, i) -> new SiteAccountingStat(rs.getObject("id", UUID.class),
                        rs.getString("code"), rs.getString("name"),
                        money(rs.getBigDecimal("invoiced")), money(rs.getBigDecimal("vat")),
                        money(rs.getBigDecimal("collected"))),
                y, m, y, m, site, site);

        return new AccountingSummary(y, m, money(invoiced), money(taxable), money(vat), count, byCategory, bySite);
    }

    public AccountingOverview overview(Actor actor, Integer year, Integer month, UUID requestedSite) {
        requireAccounting(actor);
        LocalDate today = LocalDate.now(clock);
        int y = year == null ? today.getYear() : year;
        int m = month == null ? today.getMonthValue() : month;
        YearMonth ym = YearMonth.of(y, m);
        LocalDate first = ym.atDay(1);
        LocalDate last = ym.atEndOfMonth();
        UUID site = actor.siteFilter(requestedSite);

        BigDecimal revenue = amount("""
                select coalesce(sum(amount_water + amount_fixed), 0) from invoice
                where period_year = ? and period_month = ? and status <> 'ANNULEE'
                  and (?::uuid is null or site_id = ?::uuid)
                """, y, m, site, site);
        BigDecimal invoiced = amount("""
                select coalesce(sum(total), 0) from invoice
                where period_year = ? and period_month = ? and status <> 'ANNULEE'
                  and (?::uuid is null or site_id = ?::uuid)
                """, y, m, site, site);
        BigDecimal collected = amount("""
                select coalesce(sum(amount), 0) from payment
                where cancelled_at is null and business_date between ? and ?
                  and (?::uuid is null or site_id = ?::uuid)
                """, first, last, site, site);
        BigDecimal vatCollected = amount("""
                select coalesce(sum(amount_vat), 0) from invoice
                where period_year = ? and period_month = ? and status <> 'ANNULEE'
                  and (?::uuid is null or site_id = ?::uuid)
                """, y, m, site, site);
        BigDecimal vatDeductible = amount("""
                select coalesce(sum(vat_amount), 0) from accounting_expense
                where business_date between ? and ?
                """, first, last);
        BigDecimal volume = amount("""
                select coalesce(sum(volume), 0) from invoice
                where period_year = ? and period_month = ? and status <> 'ANNULEE'
                  and (?::uuid is null or site_id = ?::uuid)
                """, y, m, site, site);

        BigDecimal expenses = amount("""
                select coalesce(sum(amount_ht), 0) from accounting_expense
                where business_date between ? and ?
                """, first, last);
        BigDecimal depreciation = depreciationFor(YearMonth.from(first), ym, site);
        expenses = expenses.add(depreciation);
        BigDecimal result = revenue.subtract(expenses);

        BigDecimal receivables = aging(actor, last, requestedSite).total();
        BigDecimal cash = amount("""
                select coalesce((select sum(amount) from payment
                                 where cancelled_at is null and business_date <= ?
                                   and (?::uuid is null or site_id = ?::uuid)), 0)
                     - coalesce((select sum(amount) from accounting_deposit
                                 where business_date <= ?
                                   and (?::uuid is null or site_id = ?::uuid)), 0)
                """, last, site, site, last, site, site);

        BigDecimal budgetAnnual = amount("""
                select coalesce(sum(annual_amount), 0) from accounting_budget
                where budget_year = ?
                """, y);
        BigDecimal budgetYtd = budgetAnnual.multiply(BigDecimal.valueOf(m))
                .divide(BigDecimal.valueOf(12), 2, RoundingMode.HALF_UP);
        BigDecimal expensesYtd = amount("""
                select coalesce(sum(amount_ht), 0) from accounting_expense
                where extract(year from business_date) = ?
                """, y);
        expensesYtd = expensesYtd.add(depreciationFor(YearMonth.of(y, 1), ym, site));

        List<ExpenseCategoryStat> byCategory = jdbc.query("""
                        select category, coalesce(sum(amount_ht), 0) as amount
                        from accounting_expense
                        where business_date between ? and ?
                        group by category order by amount desc
                        """,
                (rs, i) -> new ExpenseCategoryStat(rs.getString("category"),
                        money(rs.getBigDecimal("amount"))),
                first, last);

        BigDecimal costPerM3 = volume.signum() > 0
                ? expenses.divide(volume, 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;
        BigDecimal rate = invoiced.signum() > 0
                ? collected.multiply(HUNDRED).divide(invoiced, 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        long activeSubscribers = count("""
                select count(*) from subscriber where status = 'ACTIF'
                  and (?::uuid is null or site_id = ?::uuid)
                """, site, site);

        // Trésorerie par mode : les espèces sont nettes des versements déjà déposés.
        BigDecimal deposits = amount("""
                select coalesce(sum(amount), 0) from accounting_deposit
                where business_date <= ?
                  and (?::uuid is null or site_id = ?::uuid)
                """, last, site, site);
        Map<String, BigDecimal> collectedByMethod = new HashMap<>();
        jdbc.query("""
                        select method, coalesce(sum(amount), 0) as amount from payment
                        where cancelled_at is null and business_date <= ?
                          and (?::uuid is null or site_id = ?::uuid)
                        group by method
                        """,
                rs -> {
                    collectedByMethod.put(rs.getString("method"), rs.getBigDecimal("amount"));
                }, last, site, site);
        BigDecimal cashMethod = collectedByMethod.getOrDefault("ESPECES", BigDecimal.ZERO);
        BigDecimal bankMethod = collectedByMethod.getOrDefault("VIREMENT", BigDecimal.ZERO)
                .add(collectedByMethod.getOrDefault("CHEQUE", BigDecimal.ZERO));
        BigDecimal mobileMethod = collectedByMethod.getOrDefault("MOBILE_MONEY", BigDecimal.ZERO);
        List<CashBucket> cashBuckets = List.of(
                new CashBucket("ESPECES", money(cashMethod.subtract(deposits))),
                new CashBucket("BANQUE", money(bankMethod)),
                new CashBucket("MOBILE_MONEY", money(mobileMethod)),
                new CashBucket("DEPOSITS", money(deposits)));

        return new AccountingOverview(y, m, money(revenue), money(expenses), money(result),
                money(receivables), money(cash), money(vatCollected.subtract(vatDeductible)),
                money(volume), costPerM3, rate, money(budgetYtd), money(expensesYtd),
                activeSubscribers, byCategory, trend(site, today), cashBuckets);
    }

    private List<MonthlyPoint> trend(UUID site, LocalDate today) {
        Map<String, BigDecimal> billed = new HashMap<>();
        jdbc.query("""
                        select to_char(make_date(period_year, period_month, 1), 'YYYY-MM') as period,
                               sum(total) as amount
                        from invoice
                        where status <> 'ANNULEE' and (?::uuid is null or site_id = ?::uuid)
                        group by 1
                        """, rs -> {
                    billed.put(rs.getString("period"), rs.getBigDecimal("amount"));
                }, site, site);

        Map<String, BigDecimal> collected = new HashMap<>();
        jdbc.query("""
                        select to_char(business_date, 'YYYY-MM') as period, sum(amount) as amount
                        from payment
                        where cancelled_at is null and (?::uuid is null or site_id = ?::uuid)
                        group by 1
                        """, rs -> {
                    collected.put(rs.getString("period"), rs.getBigDecimal("amount"));
                }, site, site);

        List<MonthlyPoint> points = new ArrayList<>();
        for (int i = 5; i >= 0; i--) {
            String key = YearMonth.from(today).minusMonths(i).toString();
            points.add(new MonthlyPoint(key,
                    money(billed.getOrDefault(key, BigDecimal.ZERO)),
                    money(collected.getOrDefault(key, BigDecimal.ZERO))));
        }
        return points;
    }

    // --- États financiers -------------------------------------------------

    public FinancialStatements statements(Actor actor, Integer year, Integer month, UUID requestedSite) {
        requireAccounting(actor);
        LocalDate today = LocalDate.now(clock);
        int y = year == null ? today.getYear() : year;
        int m = month == null ? today.getMonthValue() : month;
        YearMonth ym = YearMonth.of(y, m);
        LocalDate start = LocalDate.of(y, 1, 1);
        LocalDate end = ym.atEndOfMonth();
        UUID site = actor.siteFilter(requestedSite);

        Map<String, String> labels = accountLabels();
        Map<String, String> natures = new HashMap<>();
        jdbc.query("select code, nature from accounting_account", rs -> {
            natures.put(rs.getString("code"), rs.getString("nature"));
        });

        List<TrialBalanceRow> period = trialBalanceRows(site, start, end);
        List<StatementLine> revenueLines = new ArrayList<>();
        List<StatementLine> expenseLines = new ArrayList<>();
        BigDecimal revenue = BigDecimal.ZERO;
        BigDecimal expenses = BigDecimal.ZERO;

        for (TrialBalanceRow row : period) {
            if (row.accountClass() == 7 && row.credit().subtract(row.debit()).signum() > 0) {
                BigDecimal value = row.credit().subtract(row.debit());
                revenueLines.add(new StatementLine(row.account(), row.label(), money(value)));
                revenue = revenue.add(value);
            } else if (row.accountClass() == 6 && row.debit().subtract(row.credit()).signum() > 0) {
                BigDecimal value = row.debit().subtract(row.credit());
                expenseLines.add(new StatementLine(row.account(), row.label(), money(value)));
                expenses = expenses.add(value);
            }
        }
        expenseLines.sort(Comparator.comparing(StatementLine::account));
        revenueLines.sort(Comparator.comparing(StatementLine::account));
        BigDecimal result = revenue.subtract(expenses);

        List<TrialBalanceRow> cumulative = trialBalanceRows(site, LocalDate.of(2000, 1, 1), end);
        List<StatementLine> assetLines = new ArrayList<>();
        List<StatementLine> liabilityLines = new ArrayList<>();
        BigDecimal totalAssets = BigDecimal.ZERO;
        BigDecimal totalLiabilities = BigDecimal.ZERO;

        for (TrialBalanceRow row : cumulative) {
            String nature = natures.get(row.account());
            if ("ACTIF".equals(nature)) {
                assetLines.add(new StatementLine(row.account(), labels.getOrDefault(row.account(), row.label()),
                        money(row.balance())));
                totalAssets = totalAssets.add(row.balance());
            } else if ("PASSIF".equals(nature)) {
                BigDecimal value = row.credit().subtract(row.debit());
                liabilityLines.add(new StatementLine(row.account(), labels.getOrDefault(row.account(), row.label()),
                        money(value)));
                totalLiabilities = totalLiabilities.add(value);
            }
        }
        if (result.signum() != 0) {
            liabilityLines.add(new StatementLine("1200", "Résultat de l'exercice", money(result)));
            totalLiabilities = totalLiabilities.add(result);
        }
        assetLines.sort(Comparator.comparing(StatementLine::account));
        liabilityLines.sort(Comparator.comparing(StatementLine::account));

        return new FinancialStatements(y, m, money(revenue), money(expenses), money(result),
                revenueLines, expenseLines, money(totalAssets), money(totalLiabilities),
                assetLines, liabilityLines);
    }

    public VatReport vat(Actor actor, Integer year, Integer month, UUID requestedSite) {
        requireAccounting(actor);
        LocalDate today = LocalDate.now(clock);
        int y = year == null ? today.getYear() : year;
        int m = month == null ? today.getMonthValue() : month;
        YearMonth ym = YearMonth.of(y, m);
        UUID site = actor.siteFilter(requestedSite);

        BigDecimal base = amount("""
                select coalesce(sum(amount_water + amount_fixed), 0) from invoice
                where period_year = ? and period_month = ? and status <> 'ANNULEE'
                  and (?::uuid is null or site_id = ?::uuid)
                """, y, m, site, site);
        BigDecimal collected = amount("""
                select coalesce(sum(amount_vat), 0) from invoice
                where period_year = ? and period_month = ? and status <> 'ANNULEE'
                  and (?::uuid is null or site_id = ?::uuid)
                """, y, m, site, site);
        BigDecimal deductible = amount("""
                select coalesce(sum(vat_amount), 0) from accounting_expense
                where business_date between ? and ?
                """, ym.atDay(1), ym.atEndOfMonth());
        int invoices = (int) count("""
                select count(*) from invoice
                where period_year = ? and period_month = ? and status <> 'ANNULEE'
                  and (?::uuid is null or site_id = ?::uuid)
                """, y, m, site, site);

        return new VatReport(y, m, money(base), money(collected), money(deductible),
                money(collected.subtract(deductible)), invoices);
    }

    // --- Clôture ----------------------------------------------------------

    public List<AccountingPeriod> periods(Actor actor) {
        requireAccounting(actor);
        return jdbc.query("""
                        with months as (
                            select period_year as y, period_month as m from invoice
                            union select extract(year from business_date)::int,
                                         extract(month from business_date)::int from payment
                            union select extract(year from business_date)::int,
                                         extract(month from business_date)::int from accounting_expense
                            union select extract(year from invoice_date)::int,
                                         extract(month from invoice_date)::int from accounting_supplier_invoice
                            union select extract(year from business_date)::int,
                                         extract(month from business_date)::int from accounting_supplier_payment
                            union select period_year, period_month from accounting_period
                        )
                        select distinct m.y, m.m, p.closed_at, u.full_name as closed_by, p.note
                        from months m
                        left join accounting_period p on p.period_year = m.y and p.period_month = m.m
                        left join app_user u on u.id = p.closed_by
                        order by m.y desc, m.m desc
                        """,
                (rs, i) -> new AccountingPeriod(rs.getInt("y"), rs.getInt("m"),
                        rs.getTimestamp("closed_at") != null,
                        rs.getTimestamp("closed_at") == null ? null : rs.getTimestamp("closed_at").toInstant(),
                        rs.getString("closed_by"), rs.getString("note")));
    }

    @Transactional
    public List<AccountingPeriod> closePeriod(Actor actor, Integer year, Integer month, String note) {
        requireAccountant(actor);
        LocalDate today = LocalDate.now(clock);
        int y = year == null ? today.getYear() : year;
        int m = month == null ? today.getMonthValue() : month;
        if (m < 1 || m > 12) {
            throw ApiException.badRequest("report.badPeriod", "Période invalide");
        }
        jdbc.update("""
                        insert into accounting_period (period_year, period_month, closed_by, note)
                        values (?, ?, ?, ?)
                        on conflict (period_year, period_month) do update
                            set closed_at = now(), closed_by = excluded.closed_by, note = excluded.note
                        """, y, m, actor.id(), note);
        audit.log(actor, "PERIODE_CLOTUREE", "accounting_period", y + "-" + m, note);
        return periods(actor);
    }

    // --- Versements en banque --------------------------------------------

    public List<Deposit> deposits(Actor actor, UUID requestedSite, int limit) {
        requireAccounting(actor);
        UUID site = actor.siteFilter(requestedSite);
        return jdbc.query("""
                        select d.id, d.site_id, st.code as site_code, d.business_date, d.amount,
                               d.reference, d.bank, u.full_name as deposited_by, d.deposited_at
                        from accounting_deposit d
                        join service_site st on st.id = d.site_id
                        left join app_user u on u.id = d.deposited_by
                        where (?::uuid is null or d.site_id = ?::uuid)
                        order by d.business_date desc, d.deposited_at desc
                        limit ?
                        """,
                (rs, i) -> new Deposit(rs.getObject("id", UUID.class),
                        rs.getObject("site_id", UUID.class), rs.getString("site_code"),
                        rs.getDate("business_date").toLocalDate(), money(rs.getBigDecimal("amount")),
                        rs.getString("reference"), rs.getString("bank"),
                        rs.getString("deposited_by"), rs.getTimestamp("deposited_at").toInstant()),
                site, site, Math.min(Math.max(limit, 1), 200));
    }

    @Transactional
    public List<Deposit> deposit(Actor actor, DepositRequest request) {
        requireAccounting(actor);
        if (request == null || request.amount() == null || request.amount().signum() <= 0) {
            throw ApiException.badRequest("accounting.amountInvalid", "Montant invalide");
        }
        UUID site = actor.siteFilter(request.siteId());
        if (site == null) {
            throw ApiException.badRequest("accounting.siteRequired", "Précisez le site du versement");
        }
        LocalDate date = request.businessDate() == null ? LocalDate.now(clock) : request.businessDate();
        YearMonth ym = YearMonth.from(date);
        requireOpenPeriod(ym.getYear(), ym.getMonthValue());
        jdbc.update("""
                        insert into accounting_deposit (site_id, business_date, amount, bank, reference, deposited_by)
                        values (?, ?, ?, ?, ?, ?)
                        """, site, date, money(request.amount()), emptyToNull(request.bank()),
                emptyToNull(request.reference()), actor.id());
        audit.log(actor, "VERSEMENT_BANQUE", "accounting_deposit", site + "@" + date,
                request.amount().toPlainString() + " CDF");
        return deposits(actor, null, 50);
    }

    // --- Prestations et location de compteurs ----------------------------

    public List<ChargeItem> charges(Actor actor) {
        requireAccounting(actor);
        return jdbc.query("""
                        select id, code, label, kind, default_amount, vat_rate, active
                        from accounting_charge order by active desc, code
                        """,
                (rs, i) -> new ChargeItem(rs.getObject("id", UUID.class), rs.getString("code"),
                        rs.getString("label"), rs.getString("kind"),
                        money(rs.getBigDecimal("default_amount")), money(rs.getBigDecimal("vat_rate")),
                        rs.getBoolean("active")));
    }

    @Transactional
    public List<ChargeItem> createCharge(Actor actor, ChargeRequest request) {
        requireAccountant(actor);
        if (request == null || request.code() == null || request.code().isBlank()) {
            throw ApiException.badRequest("accounting.codeRequired", "Code obligatoire");
        }
        String code = request.code().trim().toUpperCase().replaceAll("[^A-Z0-9_-]", "");
        if (code.isEmpty()) {
            throw ApiException.badRequest("accounting.codeRequired", "Code obligatoire");
        }
        jdbc.update("""
                        insert into accounting_charge (code, label, kind, default_amount, vat_rate, active)
                        values (?, ?, ?, ?, ?, true)
                        on conflict (code) do update
                            set label = excluded.label, kind = excluded.kind,
                                default_amount = excluded.default_amount,
                                vat_rate = excluded.vat_rate, active = true
                        """, code, request.label() == null ? code : request.label().trim(),
                request.kind() == null ? "AUTRE" : request.kind().toUpperCase(),
                money(request.defaultAmount()), money(request.vatRate()));
        audit.log(actor, "PRESTATION_ENREGISTREE", "accounting_charge", code,
                (request.label() == null ? code : request.label().trim()) + " — "
                        + money(request.defaultAmount()).toPlainString() + " CDF");
        return charges(actor);
    }

    @Transactional
    public List<ChargeItem> updateCharge(Actor actor, UUID id, ChargeRequest request) {
        requireAccountant(actor);
        if (id == null) {
            throw ApiException.notFound("accounting.chargeNotFound");
        }
        if (request == null || request.code() == null || request.code().isBlank()) {
            throw ApiException.badRequest("accounting.codeRequired", "Code obligatoire");
        }
        String code = request.code().trim().toUpperCase().replaceAll("[^A-Z0-9_-]", "");
        if (code.isEmpty()) {
            throw ApiException.badRequest("accounting.codeRequired", "Code obligatoire");
        }
        Integer clash = jdbc.queryForObject(
                "select count(*) from accounting_charge where code = ? and id <> ?",
                Integer.class, code, id);
        if (clash != null && clash > 0) {
            throw ApiException.conflict("accounting.codeTaken", "Ce code est déjà utilisé");
        }
        String label = request.label() == null ? code : request.label().trim();
        int updated = jdbc.update("""
                        update accounting_charge
                           set code = ?, label = ?, kind = ?, default_amount = ?, vat_rate = ?
                         where id = ?
                        """, code, label,
                request.kind() == null ? "AUTRE" : request.kind().toUpperCase(),
                money(request.defaultAmount()), money(request.vatRate()), id);
        if (updated == 0) {
            throw ApiException.notFound("accounting.chargeNotFound");
        }
        audit.log(actor, "PRESTATION_MODIFIEE", "accounting_charge", code,
                label + " — " + money(request.defaultAmount()).toPlainString() + " CDF");
        return charges(actor);
    }

    @Transactional
    public List<ChargeItem> setChargeActive(Actor actor, UUID id, boolean active) {
        requireAccountant(actor);
        List<String> codes = jdbc.query("select code from accounting_charge where id = ?",
                (rs, i) -> rs.getString(1), id);
        if (codes.isEmpty()) {
            throw ApiException.notFound("accounting.chargeNotFound");
        }
        jdbc.update("update accounting_charge set active = ? where id = ?", active, id);
        audit.log(actor, active ? "PRESTATION_REACTIVEE" : "PRESTATION_DESACTIVEE",
                "accounting_charge", codes.get(0), null);
        return charges(actor);
    }

    /** Suppression définitive du catalogue : les factures déjà émises gardent
     * leur copie du libellé et du prix, aucune ligne comptable n'est touchée. */
    @Transactional
    public List<ChargeItem> deleteCharge(Actor actor, UUID id) {
        requireAccountant(actor);
        List<String> codes = jdbc.query("select code from accounting_charge where id = ?",
                (rs, i) -> rs.getString(1), id);
        if (codes.isEmpty()) {
            throw ApiException.notFound("accounting.chargeNotFound");
        }
        jdbc.update("delete from accounting_charge where id = ?", id);
        audit.log(actor, "PRESTATION_SUPPRIMEE", "accounting_charge", codes.get(0), null);
        return charges(actor);
    }

    /** Conservé pour compatibilité : désactivation logique d'une prestation. */
    public List<ChargeItem> deactivateCharge(Actor actor, UUID id) {
        return setChargeActive(actor, id, false);
    }

    public List<MeterRental> rentals(Actor actor) {
        requireAccounting(actor);
        return jdbc.query("""
                        select caliber, monthly_amount, vat_rate, active
                        from accounting_meter_rental order by length(caliber), caliber
                        """,
                (rs, i) -> new MeterRental(rs.getString("caliber"),
                        money(rs.getBigDecimal("monthly_amount")), money(rs.getBigDecimal("vat_rate")),
                        rs.getBoolean("active")));
    }

    @Transactional
    public List<MeterRental> saveRental(Actor actor, String caliber, MeterRental request) {
        requireAccountant(actor);
        if (caliber == null || caliber.isBlank() || request == null) {
            throw ApiException.badRequest("accounting.caliberRequired", "Calibre obligatoire");
        }
        jdbc.update("""
                        insert into accounting_meter_rental (caliber, monthly_amount, vat_rate, active, updated_at)
                        values (?, ?, ?, ?, now())
                        on conflict (caliber) do update
                            set monthly_amount = excluded.monthly_amount,
                                vat_rate = excluded.vat_rate, active = excluded.active, updated_at = now()
                        """, caliber.trim(), money(request.monthlyAmount()), money(request.vatRate()),
                request.active());
        audit.log(actor, "LOYER_COMPTEUR_PARAMETRE", "accounting_setting", caliber.trim(),
                money(request.monthlyAmount()).toPlainString() + " CDF/mois — "
                        + (request.active() ? "actif" : "inactif"));
        return rentals(actor);
    }

    // --- Pénalités de retard ---------------------------------------------

    public PenaltySettings penaltySettings(Actor actor) {
        requireAccounting(actor);
        BigDecimal rate = new BigDecimal(setting("penalty.rate", "2"));
        int grace = Integer.parseInt(setting("penalty.grace_days", "15"));
        return new PenaltySettings(rate, grace);
    }

    @Transactional
    public PenaltySettings savePenaltySettings(Actor actor, PenaltySettings settings) {
        requireAccountant(actor);
        if (settings == null || settings.rate() == null || settings.rate().signum() < 0
                || settings.rate().compareTo(HUNDRED) > 0 || settings.graceDays() < 0) {
            throw ApiException.badRequest("accounting.penaltyInvalid", "Paramètres de pénalité invalides");
        }
        jdbc.update("""
                insert into accounting_setting (key, value) values ('penalty.rate', ?)
                on conflict (key) do update set value = excluded.value
                """, settings.rate().stripTrailingZeros().toPlainString());
        jdbc.update("""
                insert into accounting_setting (key, value) values ('penalty.grace_days', ?)
                on conflict (key) do update set value = excluded.value
                """, String.valueOf(settings.graceDays()));
        audit.log(actor, "PENALITES_PARAMETREES", "accounting_setting", "penalty",
                settings.rate() + "% / " + settings.graceDays() + " j");
        return penaltySettings(actor);
    }

    @Transactional
    public PenaltyResult runPenalties(Actor actor, Integer year, Integer month, UUID requestedSite) {
        requireAccountant(actor);
        LocalDate today = LocalDate.now(clock);
        int y = year == null ? today.getYear() : year;
        int m = month == null ? today.getMonthValue() : month;
        requireOpenPeriod(y, m);
        UUID site = actor.siteFilter(requestedSite);
        PenaltySettings settings = penaltySettings(actor);
        LocalDate asOf = YearMonth.of(y, m).atEndOfMonth();

        record Overdue(UUID invoiceId, UUID subscriberId, UUID siteId, BigDecimal balance) {
        }
        List<Overdue> overdue = jdbc.query("""
                        select i.id, i.subscriber_id, i.site_id, (i.total - i.paid_amount) as balance
                        from invoice i
                        where i.status in ('IMPAYEE', 'PARTIELLE') and i.total > i.paid_amount
                          and (i.due_on + (?::int * interval '1 day')) <= ?::date
                          and not exists (select 1 from accounting_penalty p where p.invoice_id = i.id)
                          and (?::uuid is null or i.site_id = ?::uuid)
                        """,
                (rs, i) -> new Overdue(rs.getObject("id", UUID.class),
                        rs.getObject("subscriber_id", UUID.class),
                        rs.getObject("site_id", UUID.class), rs.getBigDecimal("balance")),
                settings.graceDays(), asOf, site, site);

        int applied = 0;
        BigDecimal total = BigDecimal.ZERO;
        for (Overdue row : overdue) {
            BigDecimal amount = row.balance().multiply(settings.rate())
                    .divide(HUNDRED, 2, RoundingMode.HALF_UP);
            if (amount.signum() <= 0) {
                continue;
            }
            jdbc.update("""
                            insert into accounting_penalty
                                (invoice_id, subscriber_id, site_id, period_year, period_month, rate, amount, applied_by)
                            values (?, ?, ?, ?, ?, ?, ?, ?)
                            on conflict (invoice_id) do nothing
                            """, row.invoiceId(), row.subscriberId(), row.siteId(), y, m,
                    settings.rate(), amount, actor.id());
            applied++;
            total = total.add(amount);
        }
        audit.log(actor, "PENALITES_EMISES", "accounting_penalty", y + "-" + m,
                applied + " pénalité(s), " + total.toPlainString() + " CDF");
        return new PenaltyResult(applied, money(total), MONTH_KEY.format(YearMonth.of(y, m)));
    }

    // --- Dépenses d'exploitation -----------------------------------------

    public List<ExpenseView> expenses(Actor actor, LocalDate from, LocalDate to, String category) {
        requireAccounting(actor);
        LocalDate start = from == null ? YearMonth.now(clock).atDay(1) : from;
        LocalDate end = to == null ? LocalDate.now(clock) : to;
        return jdbc.query("""
                        select e.id, e.business_date, e.account_code, a.label as account_label,
                               e.supplier, e.label, e.category, e.amount_ht, e.vat_amount, e.total,
                               e.reference, e.paid, e.paid_from
                        from accounting_expense e
                        join accounting_account a on a.code = e.account_code
                        where e.business_date between ? and ?
                          and (?::text is null or e.category = ?::text)
                        order by e.business_date desc, e.created_at desc
                        """,
                (rs, i) -> new ExpenseView(rs.getObject("id", UUID.class),
                        rs.getDate("business_date").toLocalDate(), rs.getString("account_code"),
                        rs.getString("account_label"), rs.getString("supplier"), rs.getString("label"),
                        rs.getString("category"), money(rs.getBigDecimal("amount_ht")),
                        money(rs.getBigDecimal("vat_amount")), money(rs.getBigDecimal("total")),
                        rs.getString("reference"), rs.getBoolean("paid"),
                        rs.getString("paid_from")),
                start, end, emptyToNull(category), emptyToNull(category));
    }

    @Transactional
    public List<ExpenseView> createExpense(Actor actor, ExpenseRequest request) {
        requireAccountant(actor);
        validateExpense(actor, request);
        BigDecimal ht = money(request.amountHt());
        BigDecimal vat = money(request.vatAmount());
        LocalDate date = request.businessDate() == null ? LocalDate.now(clock) : request.businessDate();
        requireOpenPeriod(date.getYear(), date.getMonthValue());

        String paidFrom = "CAISSE".equalsIgnoreCase(request.paidFrom()) ? "CAISSE" : "BANQUE";
        jdbc.update("""
                        insert into accounting_expense
                            (business_date, account_code, supplier, label, category, amount_ht, vat_amount,
                             total, reference, paid, paid_from, created_by)
                        values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """, date, request.accountCode(), emptyToNull(request.supplier()),
                request.label().trim(),
                request.category() == null ? "AUTRE" : request.category().toUpperCase(),
                ht, vat, ht.add(vat), emptyToNull(request.reference()),
                Boolean.TRUE.equals(request.paid()), paidFrom, actor.id());
        audit.log(actor, "DEPENSE_ENREGISTREE", "accounting_expense", request.accountCode(),
                request.label() + " — " + ht.toPlainString() + " CDF");
        return expenses(actor, null, null, null);
    }

    @Transactional
    public List<ExpenseView> updateExpense(Actor actor, UUID id, ExpenseRequest request) {
        requireAccountant(actor);
        validateExpense(actor, request);
        LocalDate booked = jdbc.query("select business_date from accounting_expense where id = ?",
                (rs) -> {
                    return rs.next() ? rs.getDate(1).toLocalDate() : null;
                }, id);
        if (booked == null) {
            throw ApiException.notFound("accounting.expenseNotFound");
        }
        requireOpenPeriod(booked.getYear(), booked.getMonthValue());
        LocalDate date = request.businessDate() == null ? booked : request.businessDate();
        requireOpenPeriod(date.getYear(), date.getMonthValue());
        BigDecimal ht = money(request.amountHt());
        BigDecimal vat = money(request.vatAmount());
        String paidFrom = "CAISSE".equalsIgnoreCase(request.paidFrom()) ? "CAISSE" : "BANQUE";
        jdbc.update("""
                        update accounting_expense
                           set business_date = ?, account_code = ?, supplier = ?, label = ?, category = ?,
                               amount_ht = ?, vat_amount = ?, total = ?, reference = ?, paid = ?, paid_from = ?
                         where id = ?
                        """, date, request.accountCode(), emptyToNull(request.supplier()),
                request.label().trim(),
                request.category() == null ? "AUTRE" : request.category().toUpperCase(),
                ht, vat, ht.add(vat), emptyToNull(request.reference()),
                Boolean.TRUE.equals(request.paid()), paidFrom, id);
        audit.log(actor, "DEPENSE_MODIFIEE", "accounting_expense", String.valueOf(id),
                request.label() + " — " + ht.add(vat).toPlainString() + " CDF");
        return expenses(actor, null, null, null);
    }

    private void validateExpense(Actor actor, ExpenseRequest request) {
        if (request == null || request.label() == null || request.label().isBlank()
                || request.accountCode() == null || request.amountHt() == null) {
            throw ApiException.badRequest("accounting.expenseInvalid", "Dépense incomplète");
        }
        Integer accountClass = jdbc.query("select class from accounting_account where code = ? and active",
                (rs) -> {
                    return rs.next() ? rs.getInt(1) : null;
                }, request.accountCode());
        if (accountClass == null || accountClass != 6) {
            throw ApiException.badRequest("accounting.expenseAccount", "Compte de charge attendu (classe 6)");
        }
        if (money(request.amountHt()).signum() < 0 || money(request.vatAmount()).signum() < 0) {
            throw ApiException.badRequest("accounting.amountInvalid", "Montant invalide");
        }
        String category = request.category() == null ? "AUTRE" : request.category().trim().toUpperCase();
        if (!STANDARD_EXPENSE_CATEGORIES.contains(category)) {
            Role role = actor.role();
            if (role != Role.ADMIN && role != Role.DIRECTEUR && role != Role.COORDINATEUR_FINANCE) {
                throw ApiException.forbidden("auth.forbidden");
            }
            if (category.isBlank() || category.length() > 24) {
                throw ApiException.badRequest("accounting.expenseInvalid", "Catégorie invalide");
            }
        }
    }

    @Transactional
    public List<ExpenseView> deleteExpense(Actor actor, UUID id) {
        requireAccountant(actor);
        LocalDate date = jdbc.query("select business_date from accounting_expense where id = ?",
                (rs) -> {
                    return rs.next() ? rs.getDate(1).toLocalDate() : null;
                }, id);
        if (date == null) {
            throw ApiException.notFound("accounting.expenseNotFound");
        }
        requireOpenPeriod(date.getYear(), date.getMonthValue());
        jdbc.update("delete from accounting_expense where id = ?", id);
        audit.log(actor, "DEPENSE_SUPPRIMEE", "accounting_expense", String.valueOf(id), null);
        return expenses(actor, null, null, null);
    }

    // --- Immobilisations --------------------------------------------------

    public List<AssetView> assets(Actor actor) {
        requireAccounting(actor);
        LocalDate today = LocalDate.now(clock);
        return jdbc.query("""
                        select a.id, a.code, a.label, a.category, a.site_id, st.code as site_code,
                               a.acquired_on, a.cost, a.residual_value, a.useful_life_years,
                               a.account_code, a.active
                        from accounting_asset a
                        left join service_site st on st.id = a.site_id
                        order by a.active desc, a.acquired_on desc, a.code
                        """,
                (rs, i) -> {
                    BigDecimal cost = rs.getBigDecimal("cost");
                    BigDecimal residual = rs.getBigDecimal("residual_value");
                    int life = rs.getInt("useful_life_years");
                    LocalDate acquired = rs.getDate("acquired_on").toLocalDate();
                    long months = ChronoUnit.MONTHS.between(
                            YearMonth.from(acquired).atDay(1), YearMonth.from(today).atDay(1));
                    long capped = Math.max(0, Math.min(months, life * 12L));
                    BigDecimal annual = cost.subtract(residual)
                            .divide(BigDecimal.valueOf(life), 2, RoundingMode.HALF_UP);
                    BigDecimal accumulated = annual.divide(BigDecimal.valueOf(12), 2, RoundingMode.HALF_UP)
                            .multiply(BigDecimal.valueOf(capped));
                    BigDecimal net = cost.subtract(accumulated);
                    return new AssetView(rs.getObject("id", UUID.class), rs.getString("code"),
                            rs.getString("label"), rs.getString("category"),
                            rs.getObject("site_id", UUID.class), rs.getString("site_code"),
                            acquired, money(cost), money(residual), life, rs.getString("account_code"),
                            money(annual), money(accumulated), money(net), rs.getBoolean("active"));
                });
    }

    @Transactional
    public List<AssetView> createAsset(Actor actor, AssetRequest request) {
        requireAccountant(actor);
        if (request == null || request.label() == null || request.label().isBlank()
                || request.cost() == null || request.cost().signum() <= 0
                || request.usefulLifeYears() == null || request.usefulLifeYears() < 1) {
            throw ApiException.badRequest("accounting.assetInvalid", "Immobilisation incomplète");
        }
        String code = request.code() == null || request.code().isBlank()
                ? "IMM-" + System.currentTimeMillis() % 1_000_000
                : request.code().trim().toUpperCase();
        BigDecimal residual = money(request.residualValue());
        if (residual.compareTo(request.cost()) >= 0) {
            throw ApiException.badRequest("accounting.assetInvalid", "Valeur résiduelle trop élevée");
        }
        jdbc.update("""
                        insert into accounting_asset
                            (code, label, category, site_id, acquired_on, cost, residual_value,
                             useful_life_years, account_code, active)
                        values (?, ?, ?, ?, ?, ?, ?, ?, ?, true)
                        on conflict (code) do update
                            set label = excluded.label, category = excluded.category,
                                site_id = excluded.site_id, acquired_on = excluded.acquired_on,
                                cost = excluded.cost, residual_value = excluded.residual_value,
                                useful_life_years = excluded.useful_life_years,
                                account_code = excluded.account_code, active = true
                        """, code, request.label().trim(),
                request.category() == null ? "AUTRE" : request.category().toUpperCase(),
                actor.siteFilter(request.siteId()),
                request.acquiredOn() == null ? LocalDate.now(clock) : request.acquiredOn(),
                money(request.cost()), residual, request.usefulLifeYears(),
                request.accountCode() == null ? "2410" : request.accountCode());
        audit.log(actor, "IMMOBILISATION_ENREGISTREE", "accounting_asset", code,
                request.label() + " — " + request.cost().toPlainString() + " CDF");
        return assets(actor);
    }

    @Transactional
    public List<AssetView> updateAsset(Actor actor, UUID id, AssetRequest request) {
        requireAccountant(actor);
        if (request == null || request.label() == null || request.label().isBlank()
                || request.cost() == null || request.cost().signum() <= 0
                || request.usefulLifeYears() == null || request.usefulLifeYears() < 1) {
            throw ApiException.badRequest("accounting.assetInvalid", "Immobilisation incomplète");
        }
        BigDecimal residual = money(request.residualValue());
        if (residual.compareTo(request.cost()) >= 0) {
            throw ApiException.badRequest("accounting.assetInvalid", "Valeur résiduelle trop élevée");
        }
        int updated = jdbc.update("""
                        update accounting_asset
                        set label = ?, category = ?, site_id = ?, acquired_on = ?, cost = ?,
                            residual_value = ?, useful_life_years = ?, account_code = ?
                        where id = ?
                        """, request.label().trim(),
                request.category() == null ? "AUTRE" : request.category().toUpperCase(),
                actor.siteFilter(request.siteId()),
                request.acquiredOn() == null ? LocalDate.now(clock) : request.acquiredOn(),
                money(request.cost()), residual, request.usefulLifeYears(),
                request.accountCode() == null ? "2410" : request.accountCode(), id);
        if (updated == 0) {
            throw ApiException.notFound("accounting.assetNotFound");
        }
        audit.log(actor, "IMMOBILISATION_MODIFIEE", "accounting_asset", String.valueOf(id),
                request.label().trim());
        return assets(actor);
    }

    @Transactional
    public List<AssetView> activateAsset(Actor actor, UUID id) {
        requireAccountant(actor);
        int updated = jdbc.update("update accounting_asset set active = true where id = ?", id);
        if (updated == 0) {
            throw ApiException.notFound("accounting.assetNotFound");
        }
        audit.log(actor, "IMMOBILISATION_REACTIVEE", "accounting_asset", String.valueOf(id), null);
        return assets(actor);
    }

    @Transactional
    public List<AssetView> deactivateAsset(Actor actor, UUID id) {
        requireAccountant(actor);
        jdbc.update("update accounting_asset set active = false where id = ?", id);
        audit.log(actor, "IMMOBILISATION_SORTIE", "accounting_asset", String.valueOf(id), null);
        return assets(actor);
    }

    // --- Budget -----------------------------------------------------------

    public List<BudgetRow> budget(Actor actor, Integer year) {
        requireAccounting(actor);
        int y = year == null ? LocalDate.now(clock).getYear() : year;
        YearMonth current = YearMonth.now(clock);
        YearMonth limit = y == current.getYear() ? current : YearMonth.of(y, 12);

        Map<String, BigDecimal> actuals = new HashMap<>();
        jdbc.query("""
                        select account_code, sum(amount_ht) as amount from accounting_expense
                        where extract(year from business_date) = ?
                        group by account_code
                        """, rs -> {
                    actuals.put(rs.getString("account_code"), rs.getBigDecimal("amount"));
                }, y);
        actuals.merge(DEPRECIATION_EXPENSE, depreciationFor(YearMonth.of(y, 1), limit, null), BigDecimal::add);

        return jdbc.query("""
                        select a.code, a.label, coalesce(b.annual_amount, 0) as annual_amount
                        from accounting_account a
                        left join accounting_budget b on b.account_code = a.code and b.budget_year = ?
                        where a.class = 6 and a.active
                        order by a.code
                        """,
                (rs, i) -> {
                    BigDecimal annual = rs.getBigDecimal("annual_amount");
                    BigDecimal actual = actuals.getOrDefault(rs.getString("code"), BigDecimal.ZERO);
                    return new BudgetRow(y, rs.getString("code"), rs.getString("label"),
                            money(annual), money(actual), money(annual.subtract(actual)));
                }, y);
    }

    @Transactional
    public List<BudgetRow> saveBudget(Actor actor, BudgetRequest request) {
        requireAccountant(actor);
        int year = request == null || request.year() == null
                ? LocalDate.now(clock).getYear() : request.year();
        if (request != null && request.lines() != null) {
            for (var line : request.lines()) {
                if (line.accountCode() == null) {
                    continue;
                }
                jdbc.update("""
                                insert into accounting_budget (budget_year, account_code, annual_amount)
                                values (?, ?, ?)
                                on conflict (budget_year, account_code) do update
                                    set annual_amount = excluded.annual_amount
                                """, year, line.accountCode(), money(line.annualAmount()));
            }
        }
        audit.log(actor, "BUDGET_ENREGISTRE", "accounting_budget", String.valueOf(year), null);
        return budget(actor, year);
    }

    // --- Écritures diverses ----------------------------------------------

    public List<ManualEntryView> entries(Actor actor, LocalDate from, LocalDate to) {
        requireAccounting(actor);
        LocalDate start = from == null ? YearMonth.now(clock).atDay(1) : from;
        LocalDate end = to == null ? LocalDate.now(clock) : to;
        return jdbc.query("""
                        select e.id, e.business_date, e.journal, e.document, e.label,
                               u.full_name as created_by, e.created_at
                        from accounting_entry e
                        left join app_user u on u.id = e.created_by
                        where e.business_date between ? and ?
                        order by e.business_date desc, e.document desc
                        """,
                (rs, i) -> {
                    List<ManualEntryLine> lines = linesOf(rs.getObject("id", UUID.class));
                    BigDecimal total = lines.stream().map(ManualEntryLine::debit)
                            .reduce(BigDecimal.ZERO, BigDecimal::add);
                    return new ManualEntryView(rs.getObject("id", UUID.class),
                            rs.getDate("business_date").toLocalDate(), rs.getString("journal"),
                            rs.getString("document"), rs.getString("label"), rs.getString("created_by"),
                            rs.getTimestamp("created_at").toInstant(), money(total), lines);
                },
                start, end);
    }

    private List<ManualEntryLine> linesOf(UUID entryId) {
        return jdbc.query("""
                        select account_code, label, debit, credit
                        from accounting_entry_line where entry_id = ? order by position
                        """,
                (rs, i) -> new ManualEntryLine(rs.getString("account_code"), rs.getString("label"),
                        money(rs.getBigDecimal("debit")), money(rs.getBigDecimal("credit"))),
                entryId);
    }

    @Transactional
    public List<ManualEntryView> createEntry(Actor actor, ManualEntryRequest request) {
        requireAccountant(actor);
        if (request == null || request.label() == null || request.label().isBlank()
                || request.lines() == null || request.lines().size() < 2) {
            throw ApiException.badRequest("accounting.entryInvalid", "Écriture incomplète");
        }
        BigDecimal debit = BigDecimal.ZERO;
        BigDecimal credit = BigDecimal.ZERO;
        for (ManualEntryLine line : request.lines()) {
            debit = debit.add(money(line.debit()));
            credit = credit.add(money(line.credit()));
            if (line.accountCode() == null || line.accountCode().isBlank()) {
                throw ApiException.badRequest("accounting.entryAccount", "Compte obligatoire sur chaque ligne");
            }
        }
        if (debit.compareTo(credit) != 0 || debit.signum() == 0) {
            throw ApiException.badRequest("accounting.entryUnbalanced",
                    "Écriture déséquilibrée : débit " + debit.toPlainString()
                            + " ≠ crédit " + credit.toPlainString());
        }
        LocalDate date = request.businessDate() == null ? LocalDate.now(clock) : request.businessDate();
        requireOpenPeriod(date.getYear(), date.getMonthValue());
        String document = request.document() == null || request.document().isBlank()
                ? "OD-" + MONTH_KEY.format(YearMonth.from(date)).replace("-", "")
                        + "-" + String.format("%04d", count("""
                        select count(*) from accounting_entry
                        where extract(year from business_date) = ?
                          and extract(month from business_date) = ?
                        """, date.getYear(), date.getMonthValue()) + 1)
                : request.document().trim();

        UUID id = jdbc.queryForObject("""
                        insert into accounting_entry (business_date, journal, document, label, created_by)
                        values (?, ?, ?, ?, ?) returning id
                        """, (rs, i) -> rs.getObject(1, UUID.class),
                date, request.journal() == null || request.journal().isBlank()
                        ? "OD" : request.journal().trim().toUpperCase(),
                document, request.label().trim(), actor.id());

        int position = 1;
        for (ManualEntryLine line : request.lines()) {
            jdbc.update("""
                            insert into accounting_entry_line
                                (entry_id, position, account_code, label, debit, credit)
                            values (?, ?, ?, ?, ?, ?)
                            """, id, position++, line.accountCode(), emptyToNull(line.label()),
                    money(line.debit()), money(line.credit()));
        }
        audit.log(actor, "ECRITURE_DIVERSE", "accounting_entry", document,
                request.label() + " — " + debit.toPlainString() + " CDF");
        return entries(actor, null, null);
    }

    @Transactional
    public List<ManualEntryView> deleteEntry(Actor actor, UUID id) {
        requireAccountant(actor);
        List<LocalDate> dates = jdbc.query(
                "select business_date from accounting_entry where id = ?",
                (rs, i) -> rs.getDate(1).toLocalDate(), id);
        if (dates.isEmpty()) {
            throw ApiException.notFound("accounting.entryNotFound");
        }
        LocalDate date = dates.get(0);
        requireOpenPeriod(date.getYear(), date.getMonthValue());
        jdbc.update("delete from accounting_entry_line where entry_id = ?", id);
        jdbc.update("delete from accounting_entry where id = ?", id);
        audit.log(actor, "ECRITURE_SUPPRIMEE", "accounting_entry", String.valueOf(id), null);
        return entries(actor, null, null);
    }

    // --- Moteur d'écritures ----------------------------------------------

    private List<Raw> rawEntries(UUID site, LocalDate from, LocalDate to) {
        List<Raw> rows = new ArrayList<>();

        // Factures : créance abonné, produit d'exploitation et TVA collectée.
        jdbc.query("""
                        select i.issued_on, i.number, s.reference, s.full_name,
                               i.amount_water, i.amount_fixed, i.amount_vat, i.total
                        from invoice i join subscriber s on s.id = i.subscriber_id
                        where i.status <> 'ANNULEE' and i.issued_on between ? and ?
                          and (?::uuid is null or i.site_id = ?::uuid)
                        """, rs -> {
            LocalDate date = rs.getDate("issued_on").toLocalDate();
            String number = rs.getString("number");
            String label = "Facture " + number + " — " + rs.getString("reference")
                    + " " + rs.getString("full_name");
            BigDecimal total = nz(rs.getBigDecimal("total"));
            BigDecimal water = nz(rs.getBigDecimal("amount_water"));
            BigDecimal fixed = nz(rs.getBigDecimal("amount_fixed"));
            BigDecimal vat = nz(rs.getBigDecimal("amount_vat"));
            BigDecimal other = total.subtract(water).subtract(fixed).subtract(vat);

            rows.add(new Raw(date, "VE", number, RECEIVABLE, label, total, BigDecimal.ZERO));
            if (water.add(fixed).signum() > 0) {
                rows.add(new Raw(date, "VE", number, WATER_SALES, label, BigDecimal.ZERO, water.add(fixed)));
            }
            if (other.signum() > 0) {
                rows.add(new Raw(date, "VE", number, OTHER_SALES, label, BigDecimal.ZERO, other));
            }
            if (vat.signum() > 0) {
                rows.add(new Raw(date, "VE", number, VAT_COLLECTED, label, BigDecimal.ZERO, vat));
            }
        }, from, to, site, site);

        // Encaissements : caisse ou banque contre créance abonné.
        jdbc.query("""
                        select p.business_date, p.receipt_number, p.method, p.amount,
                               i.number as invoice_number, s.full_name
                        from payment p
                        join invoice i on i.id = p.invoice_id
                        join subscriber s on s.id = i.subscriber_id
                        where p.cancelled_at is null and p.business_date between ? and ?
                          and (?::uuid is null or p.site_id = ?::uuid)
                        """, rs -> {
            LocalDate date = rs.getDate("business_date").toLocalDate();
            String document = rs.getString("receipt_number");
            String label = "Encaissement " + document + " — facture "
                    + rs.getString("invoice_number") + " " + rs.getString("full_name");
            BigDecimal amount = nz(rs.getBigDecimal("amount"));
            boolean cash = "ESPECES".equals(rs.getString("method"));
            String journal = cash ? "CA" : "BQ";
            rows.add(new Raw(date, journal, document, cash ? CASH : BANK, label, amount, BigDecimal.ZERO));
            rows.add(new Raw(date, journal, document, RECEIVABLE, label, BigDecimal.ZERO, amount));
        }, from, to, site, site);

        // Pénalités de retard appliquées.
        jdbc.query("""
                        select p.applied_at::date as applied_on, p.amount, i.number, s.full_name
                        from accounting_penalty p
                        join invoice i on i.id = p.invoice_id
                        join subscriber s on s.id = p.subscriber_id
                        where p.applied_at::date between ? and ?
                          and (?::uuid is null or p.site_id = ?::uuid)
                        """, rs -> {
            LocalDate date = rs.getDate("applied_on").toLocalDate();
            String document = "PEN-" + rs.getString("number");
            String label = "Pénalité de retard — facture " + rs.getString("number")
                    + " " + rs.getString("full_name");
            BigDecimal amount = nz(rs.getBigDecimal("amount"));
            rows.add(new Raw(date, "OD", document, RECEIVABLE, label, amount, BigDecimal.ZERO));
            rows.add(new Raw(date, "OD", document, PENALTY_INCOME, label, BigDecimal.ZERO, amount));
        }, from, to, site, site);

        // Dépenses d'exploitation : charge, TVA déductible, puis dette
        // fournisseur si la dépense est à crédit, ou sortie de caisse/banque
        // si elle est déjà réglée.
        jdbc.query("""
                        select e.id, e.business_date, e.reference, e.label, e.supplier, e.category,
                               e.account_code, e.amount_ht, e.vat_amount, e.total, e.paid, e.paid_from
                        from accounting_expense e
                        where e.business_date between ? and ?
                        """, rs -> {
            LocalDate date = rs.getDate("business_date").toLocalDate();
            String reference = rs.getString("reference");
            String document = reference == null || reference.isBlank()
                    ? "DEP-" + rs.getObject("id", UUID.class).toString().substring(0, 8)
                    : reference;
            String label = (rs.getString("supplier") == null ? "" : rs.getString("supplier") + " — ")
                    + rs.getString("label");
            BigDecimal ht = nz(rs.getBigDecimal("amount_ht"));
            BigDecimal vat = nz(rs.getBigDecimal("vat_amount"));
            BigDecimal total = nz(rs.getBigDecimal("total"));
            rows.add(new Raw(date, "AC", document, rs.getString("account_code"), label, ht, BigDecimal.ZERO));
            if (vat.signum() > 0) {
                rows.add(new Raw(date, "AC", document, VAT_DEDUCTIBLE, label, vat, BigDecimal.ZERO));
            }
            String creditAccount;
            if (rs.getBoolean("paid")) {
                creditAccount = "CAISSE".equals(rs.getString("paid_from")) ? CASH : BANK;
            } else if ("PERSONNEL".equals(rs.getString("category"))) {
                creditAccount = "4210";
            } else {
                creditAccount = SUPPLIER;
            }
            rows.add(new Raw(date, "AC", document, creditAccount, label, BigDecimal.ZERO, total));
        }, from, to);

        // Factures fournisseurs : charge ou immobilisation, TVA déductible et
        // dette nominative au compte 4010.
        jdbc.query("""
                        select si.number, si.invoice_date, si.account_code, si.label,
                               s.name as supplier_name, si.amount_ht, si.vat_amount, si.total
                        from accounting_supplier_invoice si
                        join accounting_supplier s on s.id = si.supplier_id
                        where si.invoice_date between ? and ?
                        """, rs -> {
            LocalDate date = rs.getDate("invoice_date").toLocalDate();
            String document = rs.getString("number");
            String label = "Facture fournisseur " + document + " — "
                    + rs.getString("supplier_name") + " · " + rs.getString("label");
            BigDecimal ht = nz(rs.getBigDecimal("amount_ht"));
            BigDecimal vat = nz(rs.getBigDecimal("vat_amount"));
            BigDecimal total = nz(rs.getBigDecimal("total"));
            rows.add(new Raw(date, "AC", document, rs.getString("account_code"), label, ht, BigDecimal.ZERO));
            if (vat.signum() > 0) {
                rows.add(new Raw(date, "AC", document, VAT_DEDUCTIBLE, label, vat, BigDecimal.ZERO));
            }
            rows.add(new Raw(date, "AC", document, SUPPLIER, label, BigDecimal.ZERO, total));
        }, from, to);

        // Règlements fournisseurs : la dette s'éteint par la banque ou la caisse.
        jdbc.query("""
                        select p.business_date, p.method, p.amount, p.reference,
                               si.number, s.name as supplier_name
                        from accounting_supplier_payment p
                        join accounting_supplier_invoice si on si.id = p.invoice_id
                        join accounting_supplier s on s.id = si.supplier_id
                        where p.business_date between ? and ?
                        """, rs -> {
            LocalDate date = rs.getDate("business_date").toLocalDate();
            String document = rs.getString("reference") == null
                    ? "RGF-" + date : rs.getString("reference");
            String label = "Règlement fournisseur " + rs.getString("supplier_name")
                    + " — facture " + rs.getString("number");
            BigDecimal amount = nz(rs.getBigDecimal("amount"));
            boolean cash = "ESPECES".equals(rs.getString("method"));
            String journal = cash ? "CA" : "BQ";
            rows.add(new Raw(date, journal, document, SUPPLIER, label, amount, BigDecimal.ZERO));
            rows.add(new Raw(date, journal, document, cash ? CASH : BANK, label,
                    BigDecimal.ZERO, amount));
        }, from, to);

        // Versements en banque : transfert caisse → banque.
        jdbc.query("""
                        select business_date, reference, bank, amount from accounting_deposit
                        where business_date between ? and ?
                          and (?::uuid is null or site_id = ?::uuid)
                        """, rs -> {
            LocalDate date = rs.getDate("business_date").toLocalDate();
            String document = rs.getString("reference") == null
                    ? "VERS-" + date : rs.getString("reference");
            String label = "Versement en banque"
                    + (rs.getString("bank") == null ? "" : " — " + rs.getString("bank"));
            BigDecimal amount = nz(rs.getBigDecimal("amount"));
            rows.add(new Raw(date, "BQ", document, BANK, label, amount, BigDecimal.ZERO));
            rows.add(new Raw(date, "BQ", document, CASH, label, BigDecimal.ZERO, amount));
        }, from, to, site, site);

        // Écritures diverses saisies.
        jdbc.query("""
                        select e.business_date, e.journal, e.document, e.label as entry_label,
                               l.account_code, l.label as line_label, l.debit, l.credit
                        from accounting_entry e
                        join accounting_entry_line l on l.entry_id = e.id
                        where e.business_date between ? and ?
                        """, rs -> {
            String lineLabel = rs.getString("line_label");
            rows.add(new Raw(rs.getDate("business_date").toLocalDate(), rs.getString("journal"),
                    rs.getString("document"), rs.getString("account_code"),
                    rs.getString("entry_label") + (lineLabel == null ? "" : " · " + lineLabel),
                    nz(rs.getBigDecimal("debit")), nz(rs.getBigDecimal("credit"))));
        }, from, to);

        // Acquisitions d'immobilisations : apport en nature financé par le capital.
        // Le registre des biens produit ainsi sa propre écriture d'entrée, et le
        // bilan reste équilibré sans saisie manuelle de l'acquisition.
        jdbc.query("""
                        select code, label, acquired_on, cost, account_code
                        from accounting_asset where active
                        """, rs -> {
            LocalDate date = rs.getDate("acquired_on").toLocalDate();
            if (date.isBefore(from) || date.isAfter(to)) {
                return;
            }
            BigDecimal cost = nz(rs.getBigDecimal("cost"));
            String document = "ACQ-" + rs.getString("code");
            String label = "Acquisition — " + rs.getString("label");
            rows.add(new Raw(date, "OD", document, rs.getString("account_code"), label, cost, BigDecimal.ZERO));
            rows.add(new Raw(date, "OD", document, "1010", label, BigDecimal.ZERO, cost));
        });

        // Dotations aux amortissements, une écriture par mois et par bien.
        YearMonth startMonth = YearMonth.from(from);
        YearMonth endMonth = YearMonth.from(to);
        List<LocalDate[]> months = new ArrayList<>();
        for (YearMonth ym = startMonth; !ym.isAfter(endMonth); ym = ym.plusMonths(1)) {
            LocalDate date = ym.atEndOfMonth().isAfter(to) ? to : ym.atEndOfMonth();
            months.add(new LocalDate[]{date, ym.atDay(1)});
        }
        jdbc.query("""
                        select code, label, acquired_on, cost, residual_value, useful_life_years
                        from accounting_asset where active
                        """, rs -> {
            LocalDate acquired = rs.getDate("acquired_on").toLocalDate();
            int life = rs.getInt("useful_life_years");
            BigDecimal cost = nz(rs.getBigDecimal("cost"));
            BigDecimal residual = nz(rs.getBigDecimal("residual_value"));
            BigDecimal monthly = cost.subtract(residual)
                    .divide(BigDecimal.valueOf(life), 2, RoundingMode.HALF_UP)
                    .divide(BigDecimal.valueOf(12), 2, RoundingMode.HALF_UP);
            if (monthly.signum() <= 0) {
                return;
            }
            for (LocalDate[] month : months) {
                long index = ChronoUnit.MONTHS.between(YearMonth.from(acquired).atDay(1), month[1]);
                if (index < 0 || index >= life * 12L) {
                    continue;
                }
                String document = "AMO-" + rs.getString("code") + "-"
                        + MONTH_KEY.format(YearMonth.from(month[0]));
                String label = "Dotation aux amortissements — " + rs.getString("label");
                rows.add(new Raw(month[0], "OD", document, DEPRECIATION_EXPENSE, label,
                        monthly, BigDecimal.ZERO));
                rows.add(new Raw(month[0], "OD", document, DEPRECIATION_ACCOUNT, label,
                        BigDecimal.ZERO, monthly));
            }
        });

        rows.sort(Comparator.comparing(Raw::date)
                .thenComparing(Raw::journal)
                .thenComparing(Raw::document)
                .thenComparing(Raw::account));
        return rows;
    }

    private BigDecimal depreciationFor(YearMonth from, YearMonth to, UUID site) {
        BigDecimal total = BigDecimal.ZERO;
        for (YearMonth ym = from; !ym.isAfter(to); ym = ym.plusMonths(1)) {
            total = total.add(depreciationForMonth(ym, site));
        }
        return total;
    }

    private BigDecimal depreciationForMonth(YearMonth month, UUID site) {
        BigDecimal[] total = {BigDecimal.ZERO};
        LocalDate monthStart = month.atDay(1);
        jdbc.query("""
                        select acquired_on, cost, residual_value, useful_life_years
                        from accounting_asset
                        where active and acquired_on <= ?
                          and (?::uuid is null or site_id = ?::uuid)
                        """, rs -> {
            LocalDate acquired = rs.getDate("acquired_on").toLocalDate();
            int life = rs.getInt("useful_life_years");
            BigDecimal cost = nz(rs.getBigDecimal("cost"));
            BigDecimal residual = nz(rs.getBigDecimal("residual_value"));
            long index = ChronoUnit.MONTHS.between(YearMonth.from(acquired).atDay(1), monthStart);
            if (index < 0 || index >= life * 12L) {
                return;
            }
            total[0] = total[0].add(cost.subtract(residual)
                    .divide(BigDecimal.valueOf(life), 2, RoundingMode.HALF_UP)
                    .divide(BigDecimal.valueOf(12), 2, RoundingMode.HALF_UP));
        }, month.atEndOfMonth(), site, site);
        return total[0];
    }

    // --- Identité de l'agence et préparation de clôture ------------------

    public CompanyIdentity company(Actor actor) {
        requireAccounting(actor);
        return new CompanyIdentity(
                setting("company.legal_name", "Régie de Distribution d'Eau — Goma"),
                setting("company.short_name", "REGIDESO NK"),
                blankToNull(setting("company.rccm", "")),
                blankToNull(setting("company.id_nat", "")),
                setting("company.tax_center", "DGI/Goma"),
                setting("company.address", ""),
                setting("company.phone", ""),
                setting("company.email", ""),
                setting("company.province", "Nord-Kivu"));
    }

    /**
     * Points à lever avant de clôturer : dettes échues, dépenses à crédit,
     * pénalités non émises, TVA du mois, équilibre de la balance et caisse
     * restée en main. Seuls les contrôles bloquants empêchent la clôture.
     */
    public ClosingReport closingCheck(Actor actor, Integer year, Integer month) {
        requireAccounting(actor);
        LocalDate today = LocalDate.now(clock);
        int y = year == null ? today.getYear() : year;
        int m = month == null ? today.getMonthValue() : month;
        if (m < 1 || m > 12) {
            throw ApiException.badRequest("report.badPeriod", "Période invalide");
        }
        YearMonth ym = YearMonth.of(y, m);
        LocalDate start = ym.atDay(1);
        LocalDate end = ym.atEndOfMonth();
        List<ClosingCheck> checks = new ArrayList<>();

        BigDecimal supplierDue = amount("""
                select coalesce(sum(total - paid_amount), 0) from accounting_supplier_invoice
                where total > paid_amount and due_date <= ?
                """, end);
        long supplierDueCount = count("""
                select count(*) from accounting_supplier_invoice
                where total > paid_amount and due_date <= ?
                """, end);
        checks.add(new ClosingCheck("supplierDue", supplierDueCount == 0, true,
                supplierDueCount, money(supplierDue)));

        BigDecimal unpaidExpenses = amount("""
                select coalesce(sum(total), 0) from accounting_expense
                where not paid and business_date between ? and ?
                """, start, end);
        long unpaidExpenseCount = count("""
                select count(*) from accounting_expense
                where not paid and business_date between ? and ?
                """, start, end);
        checks.add(new ClosingCheck("unpaidExpenses", unpaidExpenseCount == 0, true,
                unpaidExpenseCount, money(unpaidExpenses)));

        long missingPenalties = count("""
                select count(*) from invoice i
                where i.status in ('IMPAYEE', 'PARTIELLE') and i.total > i.paid_amount
                  and i.due_on <= ?
                  and not exists (select 1 from accounting_penalty p where p.invoice_id = i.id)
                """, end);
        BigDecimal missingPenaltyAmount = amount("""
                select coalesce(sum(i.total - i.paid_amount), 0) from invoice i
                where i.status in ('IMPAYEE', 'PARTIELLE') and i.total > i.paid_amount
                  and i.due_on <= ?
                  and not exists (select 1 from accounting_penalty p where p.invoice_id = i.id)
                """, end);
        checks.add(new ClosingCheck("penalties", missingPenalties == 0, false,
                missingPenalties, money(missingPenaltyAmount)));

        VatReport vatReport = vat(actor, y, m, null);
        checks.add(new ClosingCheck("vat", true, false, vatReport.invoices(),
                money(vatReport.due())));

        TrialBalanceReport trial = trialBalance(actor, start, end, null);
        boolean balanced = trial.totalDebit().compareTo(trial.totalCredit()) == 0;
        checks.add(new ClosingCheck("balanced", balanced, true, trial.rows().size(),
                money(trial.totalDebit())));

        BigDecimal cashLeft = BigDecimal.ZERO;
        for (JournalEntry entry : journal(actor, LocalDate.of(2000, 1, 1), end, null).entries()) {
            if (CASH.equals(entry.account())) {
                cashLeft = cashLeft.add(nz(entry.debit())).subtract(nz(entry.credit()));
            }
        }
        checks.add(new ClosingCheck("cash", cashLeft.signum() <= 0, false, 0, money(cashLeft)));

        boolean closed = count("""
                select count(*) from accounting_period
                where period_year = ? and period_month = ?
                """, y, m) > 0;
        boolean ready = checks.stream()
                .filter(ClosingCheck::blocking)
                .allMatch(ClosingCheck::ok);
        return new ClosingReport(y, m, closed, ready, checks);
    }

    // --- Fournisseurs et dettes ------------------------------------------

    public List<SupplierView> suppliers(Actor actor) {
        requireAccounting(actor);
        return jdbc.query("""
                        select s.id, s.code, s.name, s.tax_id, s.phone, s.address, s.category, s.active,
                               coalesce(sum(si.total - si.paid_amount), 0) as payable,
                               count(si.id) filter (where si.total > si.paid_amount) as open_invoices
                        from accounting_supplier s
                        left join accounting_supplier_invoice si on si.supplier_id = s.id
                        group by s.id
                        order by s.active desc, s.name
                        """,
                (rs, i) -> new SupplierView(rs.getObject("id", UUID.class), rs.getString("code"),
                        rs.getString("name"), rs.getString("tax_id"), rs.getString("phone"),
                        rs.getString("address"), rs.getString("category"), rs.getBoolean("active"),
                        money(rs.getBigDecimal("payable")), rs.getInt("open_invoices")));
    }

    @Transactional
    public List<SupplierView> saveSupplier(Actor actor, SupplierRequest request) {
        requireAccountant(actor);
        if (request == null || request.code() == null || request.code().isBlank()
                || request.name() == null || request.name().isBlank()) {
            throw ApiException.badRequest("accounting.supplierInvalid",
                    "Code et nom du fournisseur obligatoires");
        }
        jdbc.update("""
                        insert into accounting_supplier (code, name, tax_id, phone, address, category, active)
                        values (?, ?, ?, ?, ?, ?, ?)
                        on conflict (code) do update
                            set name = excluded.name, tax_id = excluded.tax_id,
                                phone = excluded.phone, address = excluded.address,
                                category = excluded.category, active = excluded.active
                        """, request.code().trim().toUpperCase(), request.name().trim(),
                emptyToNull(request.taxId()), emptyToNull(request.phone()),
                emptyToNull(request.address()),
                request.category() == null || request.category().isBlank()
                        ? "AUTRE" : request.category().toUpperCase(),
                request.active() == null || request.active());
        audit.log(actor, "FOURNISSEUR_ENREGISTRE", "accounting_supplier",
                request.code().trim().toUpperCase(), request.name().trim());
        return suppliers(actor);
    }

    @Transactional
    public List<SupplierView> updateSupplier(Actor actor, UUID id, SupplierRequest request) {
        requireAccountant(actor);
        if (request == null || request.name() == null || request.name().isBlank()) {
            throw ApiException.badRequest("accounting.supplierInvalid",
                    "Nom du fournisseur obligatoire");
        }
        int updated = jdbc.update("""
                        update accounting_supplier
                        set name = ?, tax_id = ?, phone = ?, address = ?, category = ?
                        where id = ?
                        """, request.name().trim(), emptyToNull(request.taxId()),
                emptyToNull(request.phone()), emptyToNull(request.address()),
                request.category() == null || request.category().isBlank()
                        ? "AUTRE" : request.category().toUpperCase(),
                id);
        if (updated == 0) {
            throw ApiException.notFound("accounting.supplierNotFound");
        }
        audit.log(actor, "FOURNISSEUR_MODIFIE", "accounting_supplier", String.valueOf(id),
                request.name().trim());
        return suppliers(actor);
    }

    @Transactional
    public List<SupplierView> activateSupplier(Actor actor, UUID id) {
        requireAccountant(actor);
        int updated = jdbc.update("update accounting_supplier set active = true where id = ?", id);
        if (updated == 0) {
            throw ApiException.notFound("accounting.supplierNotFound");
        }
        audit.log(actor, "FOURNISSEUR_REACTIVE", "accounting_supplier", String.valueOf(id), null);
        return suppliers(actor);
    }

    @Transactional
    public List<SupplierView> deactivateSupplier(Actor actor, UUID id) {
        requireAccountant(actor);
        jdbc.update("update accounting_supplier set active = false where id = ?", id);
        audit.log(actor, "FOURNISSEUR_DESACTIVE", "accounting_supplier", String.valueOf(id), null);
        return suppliers(actor);
    }

    public List<SupplierInvoiceView> supplierInvoices(Actor actor, LocalDate from, LocalDate to,
                                                      UUID supplierId) {
        requireAccounting(actor);
        LocalDate start = from == null ? LocalDate.of(2000, 1, 1) : from;
        LocalDate end = to == null ? LocalDate.now(clock) : to;
        return jdbc.query("""
                        select si.id, si.supplier_id, s.code as supplier_code, s.name as supplier_name,
                               si.number, si.invoice_date, si.due_date, si.account_code,
                               a.label as account_label, si.label, si.amount_ht, si.vat_amount,
                               si.total, si.paid_amount, (si.total - si.paid_amount) as balance,
                               case when si.paid_amount <= 0 then 'A_ECHOIR'
                                    when si.paid_amount < si.total then 'PARTIELLE'
                                    else 'PAYEE' end as status,
                               greatest(?::date - si.due_date, 0) as overdue,
                               si.reference
                        from accounting_supplier_invoice si
                        join accounting_supplier s on s.id = si.supplier_id
                        join accounting_account a on a.code = si.account_code
                        where si.invoice_date between ? and ?
                          and (?::uuid is null or si.supplier_id = ?::uuid)
                        order by si.invoice_date desc, si.number desc
                        """,
                (rs, i) -> new SupplierInvoiceView(rs.getObject("id", UUID.class),
                        rs.getObject("supplier_id", UUID.class), rs.getString("supplier_code"),
                        rs.getString("supplier_name"), rs.getString("number"),
                        rs.getDate("invoice_date").toLocalDate(),
                        rs.getDate("due_date").toLocalDate(), rs.getString("account_code"),
                        rs.getString("account_label"), rs.getString("label"),
                        money(rs.getBigDecimal("amount_ht")), money(rs.getBigDecimal("vat_amount")),
                        money(rs.getBigDecimal("total")), money(rs.getBigDecimal("paid_amount")),
                        money(rs.getBigDecimal("balance")), rs.getString("status"),
                        rs.getInt("overdue"), rs.getString("reference")),
                LocalDate.now(clock), start, end, supplierId, supplierId);
    }

    @Transactional
    public List<SupplierInvoiceView> createSupplierInvoice(Actor actor, SupplierInvoiceRequest request) {
        requireAccountant(actor);
        if (request == null || request.supplierId() == null || request.number() == null
                || request.number().isBlank() || request.label() == null || request.label().isBlank()
                || request.accountCode() == null || request.amountHt() == null) {
            throw ApiException.badRequest("accounting.supplierInvoiceInvalid",
                    "Fournisseur, numéro, libellé et montant obligatoires");
        }
        List<String> supplier = jdbc.query("select name from accounting_supplier where id = ?",
                (rs, i) -> rs.getString("name"), request.supplierId());
        if (supplier.isEmpty()) {
            throw ApiException.notFound("accounting.supplierNotFound");
        }
        List<Integer> classes = jdbc.query(
                "select class from accounting_account where code = ? and active",
                (rs, i) -> rs.getInt(1), request.accountCode());
        Integer accountClass = classes.isEmpty() ? null : classes.get(0);
        if (accountClass == null || (accountClass != 2 && accountClass != 6)) {
            throw ApiException.badRequest("accounting.supplierInvoiceAccount",
                    "Compte de charge (classe 6) ou d'immobilisation (classe 2) attendu");
        }
        BigDecimal ht = money(request.amountHt());
        BigDecimal vat = money(request.vatAmount());
        if (ht.signum() < 0 || vat.signum() < 0 || ht.add(vat).signum() <= 0) {
            throw ApiException.badRequest("accounting.amountInvalid", "Montant invalide");
        }
        LocalDate invoiceDate = request.invoiceDate() == null
                ? LocalDate.now(clock) : request.invoiceDate();
        LocalDate dueDate = request.dueDate() == null ? invoiceDate : request.dueDate();
        if (dueDate.isBefore(invoiceDate)) {
            throw ApiException.badRequest("accounting.supplierInvoiceDue",
                    "L'échéance précède la date de facture");
        }
        requireOpenPeriod(invoiceDate.getYear(), invoiceDate.getMonthValue());
        BigDecimal total = ht.add(vat);
        jdbc.update("""
                        insert into accounting_supplier_invoice
                            (supplier_id, number, invoice_date, due_date, account_code, label,
                             amount_ht, vat_amount, total, reference, created_by)
                        values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        on conflict (supplier_id, number) do update
                            set invoice_date = excluded.invoice_date, due_date = excluded.due_date,
                                account_code = excluded.account_code, label = excluded.label,
                                amount_ht = excluded.amount_ht, vat_amount = excluded.vat_amount,
                                total = excluded.total, reference = excluded.reference,
                                paid_amount = least(accounting_supplier_invoice.paid_amount, excluded.total)
                        """, request.supplierId(), request.number().trim(), invoiceDate, dueDate,
                request.accountCode(), request.label().trim(), ht, vat, total,
                emptyToNull(request.reference()), actor.id());
        audit.log(actor, "FACTURE_FOURNISSEUR", "accounting_supplier_invoice",
                request.number().trim(), supplier.get(0) + " — " + total.toPlainString() + " CDF");
        return supplierInvoices(actor, null, null, null);
    }

    @Transactional
    public List<SupplierInvoiceView> updateSupplierInvoice(Actor actor, UUID id,
                                                           SupplierInvoiceRequest request) {
        requireAccountant(actor);
        if (request == null || request.label() == null || request.label().isBlank()
                || request.accountCode() == null || request.amountHt() == null) {
            throw ApiException.badRequest("accounting.supplierInvoiceInvalid",
                    "Libellé, compte et montant obligatoires");
        }
        List<BigDecimal> paidRows = jdbc.query(
                "select paid_amount from accounting_supplier_invoice where id = ?",
                (rs, i) -> rs.getBigDecimal(1), id);
        if (paidRows.isEmpty()) {
            throw ApiException.notFound("accounting.supplierInvoiceNotFound");
        }
        if (money(paidRows.get(0)).signum() > 0) {
            throw ApiException.conflict("accounting.supplierInvoiceLocked",
                    "Facture déjà réglée : modification impossible");
        }
        List<LocalDate> oldDates = jdbc.query(
                "select invoice_date from accounting_supplier_invoice where id = ?",
                (rs, i) -> rs.getDate(1).toLocalDate(), id);
        LocalDate oldDate = oldDates.get(0);
        requireOpenPeriod(oldDate.getYear(), oldDate.getMonthValue());

        List<Integer> classes = jdbc.query(
                "select class from accounting_account where code = ? and active",
                (rs, i) -> rs.getInt(1), request.accountCode());
        Integer accountClass = classes.isEmpty() ? null : classes.get(0);
        if (accountClass == null || (accountClass != 2 && accountClass != 6)) {
            throw ApiException.badRequest("accounting.supplierInvoiceAccount",
                    "Compte de charge (classe 6) ou d'immobilisation (classe 2) attendu");
        }
        BigDecimal ht = money(request.amountHt());
        BigDecimal vat = money(request.vatAmount());
        if (ht.signum() < 0 || vat.signum() < 0 || ht.add(vat).signum() <= 0) {
            throw ApiException.badRequest("accounting.amountInvalid", "Montant invalide");
        }
        LocalDate invoiceDate = request.invoiceDate() == null ? oldDate : request.invoiceDate();
        LocalDate dueDate = request.dueDate() == null ? invoiceDate : request.dueDate();
        if (dueDate.isBefore(invoiceDate)) {
            throw ApiException.badRequest("accounting.supplierInvoiceDue",
                    "L'échéance précède la date de facture");
        }
        requireOpenPeriod(invoiceDate.getYear(), invoiceDate.getMonthValue());
        jdbc.update("""
                        update accounting_supplier_invoice
                        set invoice_date = ?, due_date = ?, account_code = ?, label = ?,
                            amount_ht = ?, vat_amount = ?, total = ?, reference = ?
                        where id = ?
                        """, invoiceDate, dueDate, request.accountCode(), request.label().trim(),
                ht, vat, ht.add(vat), emptyToNull(request.reference()), id);
        audit.log(actor, "FACTURE_FOURNISSEUR_MODIFIEE", "accounting_supplier_invoice",
                String.valueOf(id), request.label().trim());
        return supplierInvoices(actor, null, null, null);
    }

    @Transactional
    public List<SupplierInvoiceView> deleteSupplierInvoice(Actor actor, UUID id) {
        requireAccountant(actor);
        List<LocalDate> dates = jdbc.query("""
                        select invoice_date from accounting_supplier_invoice where id = ?
                        """, (rs, i) -> rs.getDate(1).toLocalDate(), id);
        if (dates.isEmpty()) {
            throw ApiException.notFound("accounting.supplierInvoiceNotFound");
        }
        List<BigDecimal> paidRows = jdbc.query(
                "select paid_amount from accounting_supplier_invoice where id = ?",
                (rs, i) -> rs.getBigDecimal(1), id);
        Integer payments = jdbc.queryForObject(
                "select count(*) from accounting_supplier_payment where invoice_id = ?",
                Integer.class, id);
        if (money(paidRows.get(0)).signum() > 0 || (payments != null && payments > 0)) {
            throw ApiException.conflict("accounting.supplierInvoiceLocked",
                    "Facture déjà réglée : suppression impossible");
        }
        LocalDate date = dates.get(0);
        requireOpenPeriod(date.getYear(), date.getMonthValue());
        jdbc.update("delete from accounting_supplier_invoice where id = ?", id);
        audit.log(actor, "FACTURE_FOURNISSEUR_SUPPRIMEE", "accounting_supplier_invoice",
                String.valueOf(id), null);
        return supplierInvoices(actor, null, null, null);
    }

    @Transactional
    public List<SupplierInvoiceView> paySupplierInvoice(Actor actor, UUID id,
                                                        SupplierPaymentRequest request) {
        requireAccountant(actor);
        if (request == null || request.amount() == null || request.amount().signum() <= 0) {
            throw ApiException.badRequest("accounting.supplierPaymentInvalid", "Montant du règlement invalide");
        }
        List<BigDecimal[]> state = jdbc.query("""
                        select total, paid_amount from accounting_supplier_invoice where id = ? for update
                        """, (rs, i) -> new BigDecimal[]{rs.getBigDecimal("total"),
                rs.getBigDecimal("paid_amount")}, id);
        if (state.isEmpty()) {
            throw ApiException.notFound("accounting.supplierInvoiceNotFound");
        }
        BigDecimal total = nz(state.get(0)[0]);
        BigDecimal paid = nz(state.get(0)[1]);
        BigDecimal balance = total.subtract(paid);
        BigDecimal amount = money(request.amount());
        if (balance.signum() <= 0) {
            throw ApiException.conflict("accounting.supplierInvoiceSettled",
                    "Cette facture est déjà soldée");
        }
        if (amount.compareTo(balance) > 0) {
            throw ApiException.badRequest("accounting.supplierPaymentTooHigh",
                    "Le règlement dépasse le solde de " + balance.toPlainString() + " CDF");
        }
        LocalDate date = request.businessDate() == null ? LocalDate.now(clock) : request.businessDate();
        requireOpenPeriod(date.getYear(), date.getMonthValue());
        String method = request.method() == null || request.method().isBlank()
                ? "VIREMENT" : request.method().toUpperCase();
        if (!List.of("ESPECES", "VIREMENT", "CHEQUE", "MOBILE_MONEY").contains(method)) {
            throw ApiException.badRequest("accounting.supplierPaymentMethod", "Mode de règlement inconnu");
        }
        jdbc.update("""
                        insert into accounting_supplier_payment
                            (invoice_id, business_date, amount, method, reference, created_by)
                        values (?, ?, ?, ?, ?, ?)
                        """, id, date, amount, method, emptyToNull(request.reference()), actor.id());
        jdbc.update("update accounting_supplier_invoice set paid_amount = paid_amount + ? where id = ?",
                amount, id);
        audit.log(actor, "REGLEMENT_FOURNISSEUR", "accounting_supplier_invoice", String.valueOf(id),
                amount.toPlainString() + " CDF");
        return supplierInvoices(actor, null, null, null);
    }

    public SupplierAgingReport supplierAging(Actor actor, LocalDate asOf) {
        requireAccounting(actor);
        LocalDate date = asOf == null ? LocalDate.now(clock) : asOf;
        List<SupplierAgingRow> rows = jdbc.query("""
                        with open as (
                            select si.supplier_id, (si.total - si.paid_amount) as balance,
                                   (?::date - si.due_date) as age
                            from accounting_supplier_invoice si
                            where si.total > si.paid_amount
                        )
                        select s.id, s.code, s.name,
                               sum(o.balance) as balance,
                               count(*) as open_invoices,
                               greatest(max(o.age), 0) as oldest,
                               coalesce(sum(case when o.age <= 30 then o.balance else 0 end), 0) as d0,
                               coalesce(sum(case when o.age between 31 and 60 then o.balance else 0 end), 0) as d30,
                               coalesce(sum(case when o.age between 61 and 90 then o.balance else 0 end), 0) as d60,
                               coalesce(sum(case when o.age between 91 and 180 then o.balance else 0 end), 0) as d90,
                               coalesce(sum(case when o.age > 180 then o.balance else 0 end), 0) as d180,
                               coalesce(sum(case when o.age > 0 then o.balance else 0 end), 0) as overdue
                        from open o
                        join accounting_supplier s on s.id = o.supplier_id
                        group by s.id
                        order by balance desc
                        """,
                (rs, i) -> new SupplierAgingRow(rs.getObject("id", UUID.class), rs.getString("code"),
                        rs.getString("name"), money(rs.getBigDecimal("balance")),
                        rs.getInt("open_invoices"), rs.getInt("oldest"),
                        money(rs.getBigDecimal("d0")), money(rs.getBigDecimal("d30")),
                        money(rs.getBigDecimal("d60")), money(rs.getBigDecimal("d90")),
                        money(rs.getBigDecimal("d180"))),
                date);
        BigDecimal total = rows.stream().map(SupplierAgingRow::balance)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal overdue = jdbc.queryForObject("""
                select coalesce(sum(total - paid_amount), 0) from accounting_supplier_invoice
                where total > paid_amount and due_date < ?
                """, BigDecimal.class, date);
        return new SupplierAgingReport(date, money(total), money(overdue), rows);
    }

    // --- Utilitaires ------------------------------------------------------

    private Map<String, String> accountLabels() {
        Map<String, String> labels = new HashMap<>();
        jdbc.query("select code, label from accounting_account", rs -> {
            labels.put(rs.getString("code"), rs.getString("label"));
        });
        return labels;
    }

    private String setting(String key, String fallback) {
        List<String> found = jdbc.query("select value from accounting_setting where key = ?",
                (rs, i) -> rs.getString("value"), key);
        return found.isEmpty() ? fallback : found.get(0);
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }

    private String emptyToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static BigDecimal nz(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }

    private static BigDecimal money(BigDecimal value) {
        return nz(value).setScale(2, RoundingMode.HALF_UP);
    }

    private long count(String sql, Object... args) {
        Long value = jdbc.queryForObject(sql, Long.class, args);
        return value == null ? 0 : value;
    }

    private BigDecimal amount(String sql, Object... args) {
        BigDecimal value = jdbc.queryForObject(sql, BigDecimal.class, args);
        return value == null ? BigDecimal.ZERO : value;
    }
}
