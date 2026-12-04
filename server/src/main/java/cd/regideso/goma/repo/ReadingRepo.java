package cd.regideso.goma.repo;

import cd.regideso.goma.web.Dto.PendingReading;
import cd.regideso.goma.web.Dto.ReadingView;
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
public class ReadingRepo {

    private static final RowMapper<ReadingView> MAPPER = (rs, i) -> new ReadingView(
            rs.getObject("id", UUID.class),
            rs.getObject("subscriber_id", UUID.class),
            rs.getString("reference"),
            rs.getString("full_name"),
            rs.getObject("site_id", UUID.class),
            rs.getString("site_code"),
            rs.getInt("period_year"),
            rs.getInt("period_month"),
            rs.getBigDecimal("previous_index"),
            rs.getBigDecimal("current_index"),
            rs.getBigDecimal("volume"),
            Jdbc.date(rs, "read_on"),
            rs.getString("read_by"),
            rs.getString("source"),
            rs.getBoolean("billed"));

    private static final String SELECT = """
            select r.id, r.subscriber_id, s.reference, s.full_name, s.site_id, st.code as site_code,
                   r.period_year, r.period_month, r.previous_index, r.current_index, r.volume,
                   r.read_on, u.full_name as read_by, r.source,
                   exists (select 1 from invoice i where i.reading_id = r.id) as billed
            from meter_reading r
            join subscriber s on s.id = r.subscriber_id
            join service_site st on st.id = s.site_id
            left join app_user u on u.id = r.read_by
            """;

    private final NamedParameterJdbcTemplate named;
    private final JdbcTemplate jdbc;

    public ReadingRepo(NamedParameterJdbcTemplate named, JdbcTemplate jdbc) {
        this.named = named;
        this.jdbc = jdbc;
    }

    public List<ReadingView> list(UUID siteId, Integer year, Integer month, String query, int limit) {
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("limit", limit);
        StringBuilder where = new StringBuilder(" where 1 = 1 ");
        if (siteId != null) {
            where.append(" and s.site_id = :siteId ");
            params.addValue("siteId", siteId);
        }
        if (year != null && month != null) {
            where.append(" and r.period_year = :year and r.period_month = :month ");
            params.addValue("year", year).addValue("month", month);
        }
        if (query != null && !query.isBlank()) {
            where.append(" and (s.reference ilike :q or s.full_name ilike :q) ");
            params.addValue("q", "%" + query.trim() + "%");
        }
        return named.query(SELECT + where
                + " order by r.period_year desc, r.period_month desc, s.reference limit :limit",
                params, MAPPER);
    }

    public List<ReadingView> bySubscriber(UUID subscriberId) {
        return jdbc.query(SELECT + " where r.subscriber_id = ? order by r.period_year desc, r.period_month desc",
                MAPPER, subscriberId);
    }

    public Optional<ReadingView> findById(UUID id) {
        return jdbc.query(SELECT + " where r.id = ?", MAPPER, id).stream().findFirst();
    }

    /** Index de départ : dernier relevé antérieur, sinon l'index initial du compteur. */
    public BigDecimal previousIndex(UUID subscriberId, int year, int month) {
        List<BigDecimal> rows = jdbc.query("""
                select coalesce(
                    (select r.current_index from meter_reading r
                      where r.subscriber_id = ?
                        and (r.period_year < ? or (r.period_year = ? and r.period_month < ?))
                      order by r.period_year desc, r.period_month desc
                      limit 1),
                    (select s.initial_index from subscriber s where s.id = ?)
                )
                """,
                (rs, i) -> rs.getBigDecimal(1),
                subscriberId, year, year, month, subscriberId);
        return rows.isEmpty() ? BigDecimal.ZERO : rows.get(0);
    }

    public Optional<LocalDate> lastReadingDate(UUID subscriberId) {
        return jdbc.query("select max(read_on) from meter_reading where subscriber_id = ?",
                (rs, i) -> Jdbc.date(rs, 1), subscriberId).stream().filter(java.util.Objects::nonNull).findFirst();
    }

    public boolean existsForPeriod(UUID subscriberId, int year, int month) {
        Integer count = jdbc.queryForObject("""
                select count(*) from meter_reading
                where subscriber_id = ? and period_year = ? and period_month = ?
                """, Integer.class, subscriberId, year, month);
        return count != null && count > 0;
    }

    public UUID insert(UUID subscriberId, int year, int month, BigDecimal previous, BigDecimal current,
                       BigDecimal volume, LocalDate readOn, UUID readBy, String source) {
        return jdbc.queryForObject("""
                insert into meter_reading (subscriber_id, period_year, period_month, previous_index,
                                           current_index, volume, read_on, read_by, source)
                values (?, ?, ?, ?, ?, ?, ?, ?, ?)
                returning id
                """,
                (rs, i) -> rs.getObject(1, UUID.class),
                subscriberId, year, month, previous, current, volume, readOn, readBy, source);
    }

    /** Abonnés actifs du site sans relevé pour la période. */
    public List<PendingReading> pending(UUID siteId, int year, int month) {
        return jdbc.query("""
                select s.id, s.reference, s.full_name, st.code as site_code, s.category,
                       coalesce(last.current_index, s.initial_index) as last_index,
                       last.period_year, last.period_month
                from subscriber s
                join service_site st on st.id = s.site_id
                left join lateral (
                    select r.current_index, r.period_year, r.period_month
                    from meter_reading r where r.subscriber_id = s.id
                    order by r.period_year desc, r.period_month desc limit 1
                ) last on true
                where s.status = 'ACTIF'
                  and (?::uuid is null or s.site_id = ?::uuid)
                  and not exists (
                      select 1 from meter_reading r2
                      where r2.subscriber_id = s.id and r2.period_year = ? and r2.period_month = ?
                  )
                order by s.reference
                """,
                (rs, i) -> new PendingReading(
                        rs.getObject("id", UUID.class),
                        rs.getString("reference"),
                        rs.getString("full_name"),
                        rs.getString("site_code"),
                        rs.getString("category"),
                        rs.getBigDecimal("last_index"),
                        Jdbc.period(rs.getObject("period_year", Integer.class),
                                rs.getObject("period_month", Integer.class))),
                siteId, siteId, year, month);
    }

    public int countForPeriod(UUID siteId, int year, int month) {
        Integer count = jdbc.queryForObject("""
                select count(*) from meter_reading r
                join subscriber s on s.id = r.subscriber_id
                where r.period_year = ? and r.period_month = ?
                  and (?::uuid is null or s.site_id = ?::uuid)
                """, Integer.class, year, month, siteId, siteId);
        return count == null ? 0 : count;
    }
}
