package cd.regideso.goma.repo;

import cd.regideso.goma.web.Dto.InvoiceLineView;
import cd.regideso.goma.web.Dto.InvoiceView;
import cd.regideso.goma.web.Dto.Page;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public class InvoiceRepo {

    public record UnbilledReading(UUID readingId, UUID subscriberId, BigDecimal volume, String category,
                                  UUID siteId) {
    }

    public record Line(String label, BigDecimal quantity, BigDecimal unitPrice, BigDecimal amount) {
    }

    public record NewInvoice(
            UUID subscriberId,
            UUID readingId,
            UUID siteId,
            int year,
            int month,
            BigDecimal volume,
            BigDecimal amountWater,
            BigDecimal amountFixed,
            BigDecimal amountVat,
            BigDecimal total,
            LocalDate issuedOn,
            LocalDate dueOn,
            List<Line> lines
    ) {
    }

    private static final String SELECT = """
            select i.id, i.number, i.subscriber_id, s.reference, s.full_name, s.phone,
                   i.site_id, st.code as site_code, st.name as site_name,
                   i.period_year, i.period_month, i.volume, i.amount_water, i.amount_fixed,
                   i.amount_vat, i.total, i.paid_amount, (i.total - i.paid_amount) as balance,
                   i.status, i.issued_on, i.due_on
            from invoice i
            join subscriber s on s.id = i.subscriber_id
            join service_site st on st.id = i.site_id
            """;

    private static final RowMapper<InvoiceView> MAPPER = (rs, i) -> new InvoiceView(
            rs.getObject("id", UUID.class),
            rs.getString("number"),
            rs.getObject("subscriber_id", UUID.class),
            rs.getString("reference"),
            rs.getString("full_name"),
            rs.getString("phone"),
            rs.getObject("site_id", UUID.class),
            rs.getString("site_code"),
            rs.getString("site_name"),
            rs.getInt("period_year"),
            rs.getInt("period_month"),
            rs.getBigDecimal("volume"),
            rs.getBigDecimal("amount_water"),
            rs.getBigDecimal("amount_fixed"),
            rs.getBigDecimal("amount_vat"),
            rs.getBigDecimal("total"),
            rs.getBigDecimal("paid_amount"),
            rs.getBigDecimal("balance"),
            rs.getString("status"),
            Jdbc.date(rs, "issued_on"),
            Jdbc.date(rs, "due_on"),
            List.of());

    private final NamedParameterJdbcTemplate named;
    private final JdbcTemplate jdbc;

    public InvoiceRepo(NamedParameterJdbcTemplate named, JdbcTemplate jdbc) {
        this.named = named;
        this.jdbc = jdbc;
    }

    public Page<InvoiceView> page(String query, UUID siteId, String status, Integer year, Integer month,
                                  int limit, int offset) {
        MapSqlParameterSource params = new MapSqlParameterSource();
        StringBuilder where = new StringBuilder(" where 1 = 1 ");
        if (siteId != null) {
            where.append(" and i.site_id = :siteId ");
            params.addValue("siteId", siteId);
        }
        if (status != null && !status.isBlank()) {
            if ("UNPAID".equals(status)) {
                where.append(" and i.status in ('IMPAYEE', 'PARTIELLE') ");
            } else {
                where.append(" and i.status = :status ");
                params.addValue("status", status);
            }
        }
        if (year != null && month != null) {
            where.append(" and i.period_year = :year and i.period_month = :month ");
            params.addValue("year", year).addValue("month", month);
        }
        if (query != null && !query.isBlank()) {
            where.append(" and (i.number ilike :q or s.reference ilike :q or s.full_name ilike :q) ");
            params.addValue("q", "%" + query.trim() + "%");
        }

        List<InvoiceView> items = named.query(
                SELECT + where + " order by i.issued_on desc, i.number desc limit :limit offset :offset",
                params.addValue("limit", limit).addValue("offset", offset),
                MAPPER);

        Long total = named.queryForObject("""
                select count(*) from invoice i join subscriber s on s.id = i.subscriber_id
                """ + where, params, Long.class);

        return new Page<>(items, total == null ? 0 : total);
    }

    public Optional<InvoiceView> findById(UUID id) {
        return jdbc.query(SELECT + " where i.id = ?", MAPPER, id).stream().findFirst().map(this::withLines);
    }

    public Optional<InvoiceView> findByNumber(String number) {
        return jdbc.query(SELECT + " where i.number = ?", MAPPER, number).stream().findFirst().map(this::withLines);
    }

    private InvoiceView withLines(InvoiceView invoice) {
        List<InvoiceLineView> lines = jdbc.query("""
                        select label, quantity, unit_price, amount from invoice_line
                        where invoice_id = ? order by line_order
                        """,
                (rs, i) -> new InvoiceLineView(
                        rs.getString("label"),
                        rs.getBigDecimal("quantity"),
                        rs.getBigDecimal("unit_price"),
                        rs.getBigDecimal("amount")),
                invoice.id());
        return new InvoiceView(invoice.id(), invoice.number(), invoice.subscriberId(),
                invoice.subscriberReference(), invoice.subscriberName(), invoice.subscriberPhone(),
                invoice.siteId(), invoice.siteCode(), invoice.siteName(), invoice.periodYear(),
                invoice.periodMonth(), invoice.volume(), invoice.amountWater(), invoice.amountFixed(),
                invoice.amountVat(), invoice.total(), invoice.paidAmount(), invoice.balance(),
                invoice.status(), invoice.issuedOn(), invoice.dueOn(), lines);
    }

    public List<InvoiceView> bySubscriber(UUID subscriberId) {
        return jdbc.query(SELECT + " where i.subscriber_id = ? order by i.issued_on desc, i.number desc",
                MAPPER, subscriberId);
    }
    public boolean hasWaterInvoice(UUID subscriberId, int year, int month) {
        Integer count = jdbc.queryForObject("""
                select count(*) from invoice
                where subscriber_id = ? and period_year = ? and period_month = ?
                """, Integer.class, subscriberId, year, month);
        return count != null && count > 0;
    }

    /** Relevés de la période qui n'ont pas encore de facture. */
    public List<UnbilledReading> unbilled(int year, int month, UUID siteId) {
        return jdbc.query("""
                select r.id as reading_id, r.subscriber_id, r.volume, s.category, s.site_id
                from meter_reading r
                join subscriber s on s.id = r.subscriber_id
                where r.period_year = ? and r.period_month = ?
                  and (?::uuid is null or s.site_id = ?::uuid)
                  and not exists (select 1 from invoice i where i.reading_id = r.id)
                order by s.reference
                """,
                (rs, i) -> new UnbilledReading(
                        rs.getObject("reading_id", UUID.class),
                        rs.getObject("subscriber_id", UUID.class),
                        rs.getBigDecimal("volume"),
                        rs.getString("category"),
                        rs.getObject("site_id", UUID.class)),
                year, month, siteId, siteId);
    }
    public UUID insert(String number, NewInvoice invoice) {
        UUID id = jdbc.queryForObject("""
                insert into invoice (number, subscriber_id, reading_id, period_year, period_month, site_id,
                                     volume, amount_water, amount_fixed, amount_vat, total, issued_on, due_on)
                values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                returning id
                """,
                (rs, i) -> rs.getObject(1, UUID.class),
                number, invoice.subscriberId(), invoice.readingId(), invoice.year(), invoice.month(),
                invoice.siteId(), invoice.volume(), invoice.amountWater(), invoice.amountFixed(),
                invoice.amountVat(), invoice.total(), invoice.issuedOn(), invoice.dueOn());

        int order = 0;
        for (Line line : invoice.lines()) {
            order++;
            jdbc.update("""
                            insert into invoice_line (invoice_id, line_order, label, quantity, unit_price, amount)
                            values (?, ?, ?, ?, ?, ?)
                            """,
                    id, order, line.label(), line.quantity(), line.unitPrice(), line.amount());
        }
        return id;
    }

    /** Verrouille la facture pour un encaissement sûr (paiements concurrents). */
    public Optional<InvoiceView> lockForUpdate(UUID id) {
        return jdbc.query(SELECT + " where i.id = ? for update of i", MAPPER, id).stream().findFirst();
    }

    public void applyPayment(UUID id, BigDecimal paidAmount, String status) {
        jdbc.update("update invoice set paid_amount = ?, status = ? where id = ?", paidAmount, status, id);
    }

    /** Impute un montant et met à jour le statut en une seule écriture. */
    public BigDecimal addPayment(UUID id, BigDecimal amount) {
        return jdbc.queryForObject("""
                update invoice
                set paid_amount = paid_amount + ?,
                    status = case when paid_amount + ? >= total then 'PAYEE' else 'PARTIELLE' end
                where id = ?
                returning paid_amount
                """,
                BigDecimal.class, amount, amount, id);
    }

    public void cancel(UUID id) {
        jdbc.update("update invoice set status = 'ANNULEE' where id = ?", id);
    }

    public BigDecimal outstanding(UUID siteId) {
        BigDecimal value = jdbc.queryForObject("""
                select coalesce(sum(total - paid_amount), 0) from invoice
                where status in ('IMPAYEE', 'PARTIELLE')
                  and (?::uuid is null or site_id = ?::uuid)
                """, BigDecimal.class, siteId, siteId);
        return value == null ? BigDecimal.ZERO : value;
    }

    public int countUnpaid(UUID siteId) {
        Integer count = jdbc.queryForObject("""
                select count(*) from invoice
                where status in ('IMPAYEE', 'PARTIELLE')
                  and (?::uuid is null or site_id = ?::uuid)
                """, Integer.class, siteId, siteId);
        return count == null ? 0 : count;
    }
}
