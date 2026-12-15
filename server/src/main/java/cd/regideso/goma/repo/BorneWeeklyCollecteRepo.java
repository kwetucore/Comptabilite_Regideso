package cd.regideso.goma.repo;

import cd.regideso.goma.web.Dto;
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
public class BorneWeeklyCollecteRepo {

    private static final RowMapper<Dto.BorneWeeklyCollecteView> MAPPER = (rs, i) -> new Dto.BorneWeeklyCollecteView(
            rs.getObject("id", UUID.class),
            rs.getObject("subscriber_id", UUID.class),
            rs.getString("reference"),
            rs.getString("full_name"),
            rs.getInt("period_year"),
            rs.getInt("period_month"),
            rs.getInt("week"),
            rs.getBigDecimal("current_index"),
            Jdbc.date(rs, "collected_on"),
            rs.getString("collected_by"));

    private static final String SELECT = """
            select c.id, c.subscriber_id, s.reference, s.full_name,
                   c.period_year, c.period_month, c.week, c.current_index,
                   c.collected_on, u.full_name as collected_by
            from borne_weekly_collecte c
            join subscriber s on s.id = c.subscriber_id
            left join app_user u on u.id = c.collected_by
            """;

    private final NamedParameterJdbcTemplate named;
    private final JdbcTemplate jdbc;

    public BorneWeeklyCollecteRepo(NamedParameterJdbcTemplate named, JdbcTemplate jdbc) {
        this.named = named;
        this.jdbc = jdbc;
    }

    public List<Dto.BorneWeeklyCollecteView> list(UUID siteId, Integer year, Integer month, UUID subscriberId) {
        MapSqlParameterSource params = new MapSqlParameterSource();
        StringBuilder where = new StringBuilder(" where 1 = 1 ");
        if (siteId != null) {
            where.append(" and s.site_id = :siteId ");
            params.addValue("siteId", siteId);
        }
        if (year != null) {
            where.append(" and c.period_year = :year ");
            params.addValue("year", year);
        }
        if (month != null) {
            where.append(" and c.period_month = :month ");
            params.addValue("month", month);
        }
        if (subscriberId != null) {
            where.append(" and c.subscriber_id = :subId ");
            params.addValue("subId", subscriberId);
        }
        return named.query(SELECT + where + " order by s.reference, c.week", params, MAPPER);
    }

    public Optional<Dto.BorneWeeklyCollecteView> upsert(UUID subscriberId, int year, int month, int week,
                                                       BigDecimal currentIndex, LocalDate collectedOn, UUID collectedBy) {
        // insert or update
        jdbc.update("""
                insert into borne_weekly_collecte (subscriber_id, period_year, period_month, week, current_index, collected_on, collected_by)
                values (?, ?, ?, ?, ?, ?, ?)
                on conflict (subscriber_id, period_year, period_month, week)
                do update set current_index = excluded.current_index,
                              collected_on = excluded.collected_on,
                              collected_by = excluded.collected_by
                """, subscriberId, year, month, week, currentIndex, java.sql.Date.valueOf(collectedOn), collectedBy);
        List<Dto.BorneWeeklyCollecteView> rows = named.query(
                SELECT + " where c.subscriber_id = :subId and c.period_year = :y and c.period_month = :m and c.week = :w",
                new MapSqlParameterSource().addValue("subId", subscriberId).addValue("y", year).addValue("m", month).addValue("w", week),
                MAPPER);
        return rows.isEmpty() ? Optional.empty() : Optional.of(rows.get(0));
    }

    public void delete(UUID id) {
        jdbc.update("delete from borne_weekly_collecte where id = ?", id);
    }
}