package cd.regideso.goma.repo;

import cd.regideso.goma.web.Dto.MethodTotal;
import cd.regideso.goma.web.Dto.PaymentView;
import cd.regideso.goma.web.Dto.ReceiptView;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Encaissements au guichet : chaque versement est rattaché à une facture.
 */
@Repository
public class PaymentRepo {

    private static final String RECEIPT = """
            select p.id, p.receipt_number, i.number as invoice_number,
                   s.full_name, s.reference, st.name as site_name, p.method, p.payer_name,
                   u.full_name as cashier_name, p.paid_at, p.business_date, p.amount,
                   i.total as invoice_total, i.paid_amount as invoice_paid,
                   coalesce((select sum(x.total - x.paid_amount) from invoice x
                              where x.subscriber_id = s.id and x.status in ('IMPAYEE', 'PARTIELLE')), 0)
                       as subscriber_balance
            from payment p
            join invoice i on i.id = p.invoice_id
            join subscriber s on s.id = i.subscriber_id
            join service_site st on st.id = p.site_id
            join app_user u on u.id = p.cashier_id
            """;

    private static final RowMapper<ReceiptView> RECEIPT_MAPPER = (rs, i) -> new ReceiptView(
            rs.getObject("id", UUID.class),
            rs.getString("receipt_number"),
            rs.getString("invoice_number"),
            rs.getString("full_name"),
            rs.getString("reference"),
            rs.getString("site_name"),
            rs.getString("method"),
            rs.getString("payer_name"),
            rs.getString("cashier_name"),
            Jdbc.instant(rs, "paid_at"),
            Jdbc.date(rs, "business_date"),
            rs.getBigDecimal("amount"),
            rs.getBigDecimal("invoice_total"),
            rs.getBigDecimal("invoice_paid"),
            rs.getBigDecimal("subscriber_balance"));

    private static final String PAYMENT_SELECT = """
            select p.id, p.receipt_number, i.number as invoice_number,
                   s.full_name, s.reference, p.method, p.amount, p.paid_at,
                   u.full_name as cashier_name, (p.cancelled_at is not null) as cancelled
            from payment p
            join invoice i on i.id = p.invoice_id
            join subscriber s on s.id = i.subscriber_id
            join app_user u on u.id = p.cashier_id
            """;

    private static final RowMapper<PaymentView> PAYMENT = (rs, i) -> new PaymentView(
            rs.getObject("id", UUID.class),
            rs.getString("receipt_number"),
            rs.getString("invoice_number"),
            rs.getString("full_name"),
            rs.getString("reference"),
            rs.getString("method"),
            rs.getBigDecimal("amount"),
            Jdbc.instant(rs, "paid_at"),
            rs.getString("cashier_name"),
            rs.getBoolean("cancelled"));

    private final JdbcTemplate jdbc;

    public PaymentRepo(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<UUID> findByKey(String idempotencyKey) {
        return jdbc.query("select id from payment where idempotency_key = ?",
                (rs, i) -> rs.getObject(1, UUID.class), idempotencyKey).stream().findFirst();
    }

    public UUID insert(String receiptNumber, UUID invoiceId, UUID siteId, BigDecimal amount,
                       String method, String payerName, UUID cashierId, LocalDate businessDate,
                       String idempotencyKey) {
        return jdbc.queryForObject("""
                insert into payment (receipt_number, invoice_id, site_id, amount, method,
                                     payer_name, cashier_id, business_date, idempotency_key)
                values (?, ?, ?, ?, ?, ?, ?, ?, ?)
                returning id
                """,
                (rs, i) -> rs.getObject(1, UUID.class),
                receiptNumber, invoiceId, siteId, amount, method, payerName, cashierId,
                businessDate, idempotencyKey);
    }

    public Optional<ReceiptView> receipt(UUID paymentId) {
        return jdbc.query(RECEIPT + " where p.id = ?", RECEIPT_MAPPER, paymentId).stream().findFirst();
    }

    public List<PaymentView> byDate(UUID siteId, LocalDate date) {
        return jdbc.query(PAYMENT_SELECT + """
                         where p.business_date = ?
                           and (?::uuid is null or p.site_id = ?::uuid)
                         order by p.paid_at
                        """,
                PAYMENT, date, siteId, siteId);
    }

    public List<PaymentView> byInvoice(UUID invoiceId) {
        return jdbc.query(PAYMENT_SELECT + " where p.invoice_id = ? order by p.paid_at",
                PAYMENT, invoiceId);
    }

    public BigDecimal sumForDate(UUID siteId, LocalDate date) {
        BigDecimal value = jdbc.queryForObject("""
                select coalesce(sum(amount), 0) from payment
                where business_date = ? and cancelled_at is null
                  and (?::uuid is null or site_id = ?::uuid)
                """, BigDecimal.class, date, siteId, siteId);
        return value == null ? BigDecimal.ZERO : value;
    }

    public BigDecimal sumForMonth(UUID siteId, int year, int month) {
        BigDecimal value = jdbc.queryForObject("""
                select coalesce(sum(amount), 0) from payment
                where extract(year from business_date) = ? and extract(month from business_date) = ?
                  and cancelled_at is null
                  and (?::uuid is null or site_id = ?::uuid)
                """, BigDecimal.class, year, month, siteId, siteId);
        return value == null ? BigDecimal.ZERO : value;
    }

    public List<MethodTotal> totalsByMethod(UUID siteId, LocalDate date) {
        return jdbc.query("""
                        select method, sum(amount) as amount, count(*) as total
                        from payment
                        where business_date = ? and cancelled_at is null
                          and (?::uuid is null or site_id = ?::uuid)
                        group by method
                        order by method
                        """,
                (rs, i) -> new MethodTotal(
                        rs.getString("method"),
                        rs.getBigDecimal("amount"),
                        rs.getInt("total")),
                date, siteId, siteId);
    }

    public int countForDate(UUID siteId, LocalDate date) {
        Integer count = jdbc.queryForObject("""
                select count(*) from payment
                where business_date = ? and cancelled_at is null
                  and (?::uuid is null or site_id = ?::uuid)
                """, Integer.class, date, siteId, siteId);
        return count == null ? 0 : count;
    }

    public Instant lastPaymentAt(UUID siteId) {
        return jdbc.query("select max(paid_at) from payment where (?::uuid is null or site_id = ?::uuid)",
                (rs, i) -> Jdbc.instant(rs, 1), siteId, siteId).stream().findFirst().orElse(null);
    }
}
