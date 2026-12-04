package cd.regideso.goma.service;

import cd.regideso.goma.repo.CashRepo;
import cd.regideso.goma.repo.InvoiceRepo;
import cd.regideso.goma.repo.PaymentRepo;
import cd.regideso.goma.repo.ReadingRepo;
import cd.regideso.goma.repo.SiteRepo;
import cd.regideso.goma.security.Actor;
import cd.regideso.goma.web.ApiException;
import cd.regideso.goma.web.Dto.ArrearsRow;
import cd.regideso.goma.web.Dto.CashSessionView;
import cd.regideso.goma.web.Dto.CloseCashRequest;
import cd.regideso.goma.web.Dto.DailyReport;
import cd.regideso.goma.web.Dto.Dashboard;
import cd.regideso.goma.web.Dto.MonthlyPoint;
import cd.regideso.goma.web.Dto.PeriodReport;
import cd.regideso.goma.web.Dto.SiteStat;
import cd.regideso.goma.web.Dto.SiteView;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class ReportService {

    private final JdbcTemplate jdbc;
    private final InvoiceRepo invoices;
    private final PaymentRepo payments;
    private final ReadingRepo readings;
    private final SiteRepo sites;
    private final CashRepo cash;
    private final AuditService audit;
    private final Clock clock;

    public ReportService(JdbcTemplate jdbc, InvoiceRepo invoices, PaymentRepo payments, ReadingRepo readings,
                         SiteRepo sites, CashRepo cash, AuditService audit, Clock clock) {
        this.jdbc = jdbc;
        this.invoices = invoices;
        this.payments = payments;
        this.readings = readings;
        this.sites = sites;
        this.cash = cash;
        this.audit = audit;
        this.clock = clock;
    }

    public Dashboard dashboard(Actor actor) {
        LocalDate today = LocalDate.now(clock);
        UUID siteFilter = actor.siteFilter(null);

        long active = count("select count(*) from subscriber where status = 'ACTIF' and (?::uuid is null or site_id = ?::uuid)", siteFilter, siteFilter);
        long total = count("select count(*) from subscriber where status <> 'RESILIE' and (?::uuid is null or site_id = ?::uuid)", siteFilter, siteFilter);

        List<SiteStat> siteStats = new ArrayList<>();
        for (SiteView site : sites.findAll()) {
            if (siteFilter != null && !siteFilter.equals(site.id())) {
                continue;
            }
            siteStats.add(new SiteStat(site.id(), site.code(), site.name(),
                    site.subscribers(), invoices.outstanding(site.id()),
                    payments.sumForMonth(site.id(), today.getYear(), today.getMonthValue())));
        }

        return new Dashboard(
                YearMonth.from(today).toString(),
                today,
                total,
                active,
                invoices.countUnpaid(siteFilter),
                invoices.outstanding(siteFilter),
                payments.sumForDate(siteFilter, today),
                payments.sumForMonth(siteFilter, today.getYear(), today.getMonthValue()),
                readings.countForPeriod(siteFilter, today.getYear(), today.getMonthValue()),
                readings.pending(siteFilter, today.getYear(), today.getMonthValue()).size(),
                siteStats,
                trend(siteFilter, today));
    }

    private List<MonthlyPoint> trend(UUID siteFilter, LocalDate today) {
        Map<String, BigDecimal> billed = new HashMap<>();
        jdbc.query("""
                        select to_char(make_date(period_year, period_month, 1), 'YYYY-MM') as period,
                               sum(total) as amount
                        from invoice
                        where status <> 'ANNULEE'
                          and (?::uuid is null or site_id = ?::uuid)
                        group by 1
                        """,
                rs -> {
                    billed.put(rs.getString("period"), rs.getBigDecimal("amount"));
                }, siteFilter, siteFilter);

        Map<String, BigDecimal> collected = new HashMap<>();
        jdbc.query("""
                        select to_char(business_date, 'YYYY-MM') as period, sum(amount) as amount
                        from payment
                        where cancelled_at is null
                          and (?::uuid is null or site_id = ?::uuid)
                        group by 1
                        """,
                rs -> {
                    collected.put(rs.getString("period"), rs.getBigDecimal("amount"));
                }, siteFilter, siteFilter);

        List<MonthlyPoint> points = new ArrayList<>();
        for (int i = 5; i >= 0; i--) {
            String key = YearMonth.from(today).minusMonths(i).toString();
            points.add(new MonthlyPoint(key,
                    billed.getOrDefault(key, BigDecimal.ZERO),
                    collected.getOrDefault(key, BigDecimal.ZERO)));
        }
        return points;
    }

    public PeriodReport period(Actor actor, Integer year, Integer month) {
        LocalDate today = LocalDate.now(clock);
        int y = year == null ? today.getYear() : year;
        int m = month == null ? today.getMonthValue() : month;
        if (m < 1 || m > 12) {
            throw ApiException.badRequest("report.badPeriod", "Période invalide");
        }
        UUID siteFilter = actor.siteFilter(null);

        BigDecimal billed = money("""
                select coalesce(sum(total), 0) from invoice
                where period_year = ? and period_month = ? and status <> 'ANNULEE'
                  and (?::uuid is null or site_id = ?::uuid)
                """, y, m, siteFilter, siteFilter);
        BigDecimal outstanding = money("""
                select coalesce(sum(total - paid_amount), 0) from invoice
                where status in ('IMPAYEE', 'PARTIELLE')
                  and (?::uuid is null or site_id = ?::uuid)
                """, siteFilter, siteFilter);
        int invoiceCount = (int) count("""
                select count(*) from invoice where period_year = ? and period_month = ?
                  and (?::uuid is null or site_id = ?::uuid)
                """, y, m, siteFilter, siteFilter);
        int paidCount = (int) count("""
                select count(*) from invoice where period_year = ? and period_month = ?
                  and status = 'PAYEE' and (?::uuid is null or site_id = ?::uuid)
                """, y, m, siteFilter, siteFilter);

        List<SiteStat> siteStats = new ArrayList<>();
        for (SiteView site : sites.findAll()) {
            if (siteFilter != null && !siteFilter.equals(site.id())) {
                continue;
            }
            siteStats.add(new SiteStat(site.id(), site.code(), site.name(), site.subscribers(),
                    invoices.outstanding(site.id()),
                    payments.sumForMonth(site.id(), y, m)));
        }

        return new PeriodReport(y, m, billed,
                payments.sumForMonth(siteFilter, y, m), outstanding, invoiceCount, paidCount, siteStats);
    }

    public List<ArrearsRow> arrears(Actor actor, int limit) {
        UUID siteFilter = actor.siteFilter(null);
        return jdbc.query("""
                        select s.id, s.reference, s.full_name, st.code as site_code, s.phone,
                               sum(i.total - i.paid_amount) as balance,
                               count(*) as unpaid_invoices,
                               max(current_date - i.issued_on) as oldest_days
                        from invoice i
                        join subscriber s on s.id = i.subscriber_id
                        join service_site st on st.id = s.site_id
                        where i.status in ('IMPAYEE', 'PARTIELLE')
                          and (?::uuid is null or i.site_id = ?::uuid)
                        group by s.id, s.reference, s.full_name, st.code, s.phone
                        having sum(i.total - i.paid_amount) > 0
                        order by balance desc
                        limit ?
                        """,
                (rs, i) -> new ArrearsRow(
                        rs.getObject("id", UUID.class),
                        rs.getString("reference"),
                        rs.getString("full_name"),
                        rs.getString("site_code"),
                        rs.getString("phone"),
                        rs.getBigDecimal("balance"),
                        rs.getInt("unpaid_invoices"),
                        rs.getInt("oldest_days")),
                siteFilter, siteFilter, limit);
    }

    public DailyReport daily(Actor actor, LocalDate date, UUID siteId) {
        LocalDate day = date == null ? LocalDate.now(clock) : date;
        UUID target = actor.siteFilter(siteId);
        String siteName = target == null
                ? "Tous les sites"
                : sites.findById(target).map(SiteView::name).orElse("Tous les sites");

        CashSessionView session = target == null ? null
                : cash.find(target, day).orElse(null);

        return new DailyReport(day, target, siteName,
                payments.sumForDate(target, day),
                payments.countForDate(target, day),
                payments.totalsByMethod(target, day),
                payments.byDate(target, day),
                session);
    }

    @Transactional
    public CashSessionView closeCash(Actor actor, LocalDate date, UUID siteId, CloseCashRequest request) {
        if (request == null || request.countedAmount() == null) {
            throw ApiException.badRequest("cash.countRequired", "Montant compté obligatoire");
        }
        LocalDate day = date == null ? LocalDate.now(clock) : date;
        UUID target = actor.siteFilter(siteId);
        if (target == null) {
            throw ApiException.badRequest("cash.siteRequired", "Précisez le site à clôturer");
        }
        if (day.isAfter(LocalDate.now(clock))) {
            throw ApiException.badRequest("cash.futureDate", "Impossible de clôturer une journée future");
        }

        BigDecimal expected = payments.sumForDate(target, day);
        BigDecimal counted = request.countedAmount().setScale(2, java.math.RoundingMode.HALF_UP);
        BigDecimal variance = counted.subtract(expected);

        cash.close(target, day, actor.id(), expected, counted, variance, request.note());
        audit.log(actor, "CAISSE_CLOTUREE", "cash_session", target + "@" + day,
                "attendu " + expected.toPlainString() + ", compté " + counted.toPlainString()
                        + ", écart " + variance.toPlainString());

        return cash.find(target, day).orElseThrow(() -> ApiException.notFound("cash.notFound"));
    }

    public List<CashSessionView> sessions(Actor actor) {
        return cash.recent(actor.siteFilter(null), 30);
    }

    private long count(String sql, Object... args) {
        Long value = jdbc.queryForObject(sql, Long.class, args);
        return value == null ? 0 : value;
    }

    private BigDecimal money(String sql, Object... args) {
        BigDecimal value = jdbc.queryForObject(sql, BigDecimal.class, args);
        return value == null ? BigDecimal.ZERO : value;
    }
}
