package cd.regideso.goma.repo;

import cd.regideso.goma.web.Dto.Page;
import cd.regideso.goma.web.Dto.SubscriberRequest;
import cd.regideso.goma.web.Dto.SubscriberView;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Repository
public class SubscriberRepo {

    private static final RowMapper<SubscriberView> MAPPER = (rs, i) -> new SubscriberView(
            rs.getObject("id", UUID.class),
            rs.getString("reference"),
            rs.getString("full_name"),
            rs.getString("phone"),
            rs.getString("address"),
            rs.getString("notes"),
            rs.getString("quartier"),
            rs.getString("commune"),
            rs.getString("category"),
            rs.getString("payer_type"),
            rs.getString("status"),
            rs.getObject("site_id", UUID.class),
            rs.getString("site_code"),
            rs.getString("site_name"),
            rs.getString("meter_serial"),
            rs.getString("meter_caliber"),
            rs.getBigDecimal("initial_index"),
            rs.getBigDecimal("last_index"),
            Jdbc.period(rs.getObject("period_year", Integer.class), rs.getObject("period_month", Integer.class)),
            rs.getBigDecimal("balance"),
            Jdbc.instant(rs, "created_at"));

    private static final String SELECT = """
            select s.id, s.reference, s.full_name, s.phone, s.address, s.notes, s.quartier, s.commune,
                   s.category, s.payer_type, s.status,
                   s.site_id, st.code as site_code, st.name as site_name,
                   s.meter_serial, s.meter_caliber, s.initial_index, s.created_at,
                   coalesce(last.current_index, s.initial_index) as last_index,
                   last.period_year, last.period_month,
                   coalesce(bal.balance, 0) as balance
            from subscriber s
            join service_site st on st.id = s.site_id
            left join lateral (
                select r.current_index, r.period_year, r.period_month
                from meter_reading r
                where r.subscriber_id = s.id
                order by r.period_year desc, r.period_month desc
                limit 1
            ) last on true
            left join lateral (
                select sum(i.total - i.paid_amount) as balance
                from invoice i
                where i.subscriber_id = s.id and i.status <> 'ANNULEE'
            ) bal on true
            """;

    private final NamedParameterJdbcTemplate named;
    private final JdbcTemplate jdbc;

    public SubscriberRepo(NamedParameterJdbcTemplate named, JdbcTemplate jdbc) {
        this.named = named;
        this.jdbc = jdbc;
    }

    public Page<SubscriberView> page(String query, UUID siteId, String status, int limit, int offset) {
        MapSqlParameterSource params = new MapSqlParameterSource();
        String where = filters(query, siteId, status, params);

        List<SubscriberView> items = named.query(
                SELECT + where + " order by s.reference limit :limit offset :offset",
                params.addValue("limit", limit).addValue("offset", offset),
                MAPPER);

        Long total = named.queryForObject(
                "select count(*) from subscriber s " + where, params, Long.class);

        return new Page<>(items, total == null ? 0 : total);
    }

    private String filters(String query, UUID siteId, String status, MapSqlParameterSource params) {
        StringBuilder where = new StringBuilder(" where 1 = 1 ");
        if (siteId != null) {
            where.append(" and s.site_id = :siteId ");
            params.addValue("siteId", siteId);
        }
        if (status != null && !status.isBlank()) {
            where.append(" and s.status = :status ");
            params.addValue("status", status);
        }
        if (query != null && !query.isBlank()) {
            where.append(" and (s.reference ilike :q or s.full_name ilike :q or s.phone ilike :q"
                    + " or s.meter_serial ilike :q or s.quartier ilike :q) ");
            params.addValue("q", "%" + query.trim() + "%");
        }
        return where.toString();
    }

    public Optional<SubscriberView> findById(UUID id) {
        List<SubscriberView> rows = jdbc.query(SELECT + " where s.id = ?", MAPPER, id);
        return rows.stream().findFirst();
    }

    public Optional<SubscriberView> findByReference(String reference) {
        List<SubscriberView> rows = jdbc.query(SELECT + " where upper(s.reference) = upper(?)", MAPPER, reference.trim());
        return rows.stream().findFirst();
    }

    public boolean referenceExists(String reference) {
        Integer count = jdbc.queryForObject(
                "select count(*) from subscriber where upper(reference) = upper(?)", Integer.class, reference.trim());
        return count != null && count > 0;
    }

    public UUID create(SubscriberRequest request) {
        return jdbc.queryForObject("""
                insert into subscriber (reference, full_name, phone, address, quartier, commune, category,
                                        site_id, meter_serial, meter_caliber, initial_index, status, notes,
                                        payer_type)
                values (upper(?), ?, ?, ?, ?, ?, ?, ?, ?, ?, coalesce(?, 0), coalesce(?, 'ACTIF'), ?,
                        coalesce(?, 'PRIVE'))
                returning id
                """,
                (rs, i) -> rs.getObject(1, UUID.class),
                request.reference().trim(), request.fullName().trim(), request.phone(), request.address(),
                request.quartier(), request.commune(), request.category(), request.siteId(),
                request.meterSerial(), request.meterCaliber(), request.initialIndex(), request.status(),
                request.notes(), request.payerType());
    }

    public void update(UUID id, SubscriberRequest request) {
        jdbc.update("""
                update subscriber
                set full_name = ?, phone = ?, address = ?, quartier = ?, commune = ?, category = ?,
                    site_id = ?, meter_serial = ?, meter_caliber = ?, status = coalesce(?, status),
                    notes = ?, payer_type = coalesce(?, payer_type)
                where id = ?
                """,
                request.fullName().trim(), request.phone(), request.address(), request.quartier(),
                request.commune(), request.category(), request.siteId(), request.meterSerial(),
                request.meterCaliber(), request.status(), request.notes(), request.payerType(), id);
    }

    /** Prochaine référence libre du site, au format GOM-004822. */
    public String nextReference(String siteCode) {
        String prefix = siteCode.toUpperCase() + "-";
        Integer max = jdbc.queryForObject("""
                select coalesce(max(nullif(regexp_replace(reference, '\\D', '', 'g'), '')::int), 0)
                from subscriber
                where reference like ?
                """, Integer.class, prefix + "%");
        int next = (max == null ? 0 : max) + 1;
        return prefix + String.format("%06d", next);
    }

    public Map<String, BigDecimal> countsByStatus(UUID siteId) {
        Map<String, BigDecimal> counts = new HashMap<>();
        jdbc.query("""
                select status, count(*) as total from subscriber
                where (?::uuid is null or site_id = ?::uuid)
                group by status
                """,
                rs -> {
                    counts.put(rs.getString("status"), BigDecimal.valueOf(rs.getLong("total")));
                }, siteId, siteId);
        return counts;
    }
}
