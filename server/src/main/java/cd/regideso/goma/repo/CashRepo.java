package cd.regideso.goma.repo;

import cd.regideso.goma.web.Dto.CashSessionView;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public class CashRepo {

    private static final RowMapper<CashSessionView> MAPPER = (rs, i) -> new CashSessionView(
            rs.getObject("id", UUID.class),
            rs.getObject("site_id", UUID.class),
            rs.getString("site_code"),
            rs.getString("site_name"),
            Jdbc.date(rs, "business_date"),
            rs.getBigDecimal("expected_amount"),
            rs.getBigDecimal("counted_amount"),
            rs.getBigDecimal("variance"),
            rs.getTimestamp("closed_at") != null,
            rs.getString("closed_by_name"),
            Jdbc.instant(rs, "closed_at"),
            rs.getString("note"));

    private static final String SELECT = """
            select c.id, c.site_id, st.code as site_code, st.name as site_name, c.business_date,
                   c.expected_amount, c.counted_amount, c.variance, c.closed_at, c.note,
                   u.full_name as closed_by_name
            from cash_session c
            join service_site st on st.id = c.site_id
            left join app_user u on u.id = c.closed_by
            """;

    private final JdbcTemplate jdbc;

    public CashRepo(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<CashSessionView> find(UUID siteId, LocalDate date) {
        return jdbc.query(SELECT + " where c.site_id = ? and c.business_date = ?", MAPPER, siteId, date)
                .stream().findFirst();
    }

    public List<CashSessionView> recent(UUID siteId, int limit) {
        return jdbc.query(SELECT + """
                where (?::uuid is null or c.site_id = ?::uuid)
                order by c.business_date desc, st.code
                limit ?
                """, MAPPER, siteId, siteId, limit);
    }

    public UUID close(UUID siteId, LocalDate date, UUID closedBy, BigDecimal expected, BigDecimal counted,
                      BigDecimal variance, String note) {
        return jdbc.queryForObject("""
                insert into cash_session (site_id, business_date, expected_amount, closed_by, closed_at,
                                          counted_amount, variance, note)
                values (?, ?, ?, ?, now(), ?, ?, ?)
                on conflict (site_id, business_date) do update
                    set expected_amount = excluded.expected_amount,
                        closed_by = excluded.closed_by,
                        closed_at = now(),
                        counted_amount = excluded.counted_amount,
                        variance = excluded.variance,
                        note = excluded.note
                returning id
                """,
                (rs, i) -> rs.getObject(1, UUID.class),
                siteId, date, expected, closedBy, counted, variance, note);
    }
}
