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
public class BorneDailyCollecteRepo {

    private static final RowMapper<Dto.BorneDailyCollecteView> MAPPER = (rs, i) -> new Dto.BorneDailyCollecteView(
            rs.getObject("id", UUID.class),
            rs.getObject("subscriber_id", UUID.class),
            rs.getString("reference"),
            rs.getString("full_name"),
            Jdbc.date(rs, "collect_date"),
            rs.getBigDecimal("previous_index"),
            rs.getBigDecimal("current_index"),
            rs.getBigDecimal("volume"),
            rs.getString("notes"),
            rs.getString("collected_by"));

    private static final String SELECT = """
            select c.id, c.subscriber_id, s.reference, s.full_name,
                   c.collect_date, c.previous_index, c.current_index, c.volume,
                   c.notes, u.full_name as collected_by
            from borne_daily_collecte c
            join subscriber s on s.id = c.subscriber_id
            left join app_user u on u.id = c.collected_by
            """;

    private final NamedParameterJdbcTemplate named;
    private final JdbcTemplate jdbc;

    public BorneDailyCollecteRepo(NamedParameterJdbcTemplate named, JdbcTemplate jdbc) {
        this.named = named;
        this.jdbc = jdbc;
    }

    public List<Dto.BorneDailyCollecteView> list(UUID siteId, LocalDate date, UUID subscriberId) {
        MapSqlParameterSource params = new MapSqlParameterSource();
        StringBuilder where = new StringBuilder(" where 1 = 1 ");
        if (siteId != null) {
            where.append(" and s.site_id = :siteId ");
            params.addValue("siteId", siteId);
        }
        if (date != null) {
            where.append(" and c.collect_date = :date ");
            params.addValue("date", java.sql.Date.valueOf(date));
        }
        if (subscriberId != null) {
            where.append(" and c.subscriber_id = :subId ");
            params.addValue("subId", subscriberId);
        }
        return named.query(SELECT + where + " order by s.reference", params, MAPPER);
    }

    public Optional<Dto.BorneDailyCollecteView> upsert(UUID subscriberId, LocalDate collectDate,
                                                       BigDecimal currentIndex, BigDecimal previousIndex, UUID collectedBy) {
        BigDecimal prev = previousIndex == null ? BigDecimal.ZERO : previousIndex;
        BigDecimal volume = currentIndex.subtract(prev);
        if (volume.signum() < 0) volume = BigDecimal.ZERO;
        jdbc.update("""
                insert into borne_daily_collecte (subscriber_id, collect_date, previous_index, current_index, volume, collected_by)
                values (?, ?, ?, ?, ?, ?)
                on conflict (subscriber_id, collect_date)
                do update set previous_index = excluded.previous_index,
                              current_index = excluded.current_index,
                              volume = excluded.volume,
                              collected_by = excluded.collected_by,
                              updated_at = now()
                """, subscriberId, java.sql.Date.valueOf(collectDate), prev, currentIndex, volume, collectedBy);
        List<Dto.BorneDailyCollecteView> rows = named.query(
                SELECT + " where c.subscriber_id = :subId and c.collect_date = :d",
                new MapSqlParameterSource().addValue("subId", subscriberId).addValue("d", java.sql.Date.valueOf(collectDate)),
                MAPPER);
        return rows.isEmpty() ? Optional.empty() : Optional.of(rows.get(0));
    }

    public void delete(UUID id) {
        jdbc.update("delete from borne_daily_collecte where id = ?", id);
    }
}