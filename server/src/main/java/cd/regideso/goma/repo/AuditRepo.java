package cd.regideso.goma.repo;

import cd.regideso.goma.web.Dto.AuditView;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Repository
public class AuditRepo {

    private static final RowMapper<AuditView> MAPPER = (rs, i) -> new AuditView(
            rs.getLong("id"),
            Jdbc.instant(rs, "at"),
            rs.getString("actor_name"),
            rs.getString("action"),
            rs.getString("entity"),
            rs.getString("entity_id"),
            rs.getString("detail"),
            rs.getString("ip"));

    private final JdbcTemplate jdbc;
    private final ZoneId zone = ZoneId.of("Africa/Lubumbashi");

    public AuditRepo(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void insert(UUID actorId, String actorName, String action, String entity, String entityId,
                       String detail, String ip) {
        jdbc.update("""
                insert into audit_log (actor_id, actor_name, action, entity, entity_id, detail, ip)
                values (?, ?, ?, ?, ?, ?, ?)
                """, actorId, actorName, action, entity, entityId, detail, ip);
    }

    public List<AuditView> page(int limit, int offset, String action, String actor, String q,
                                LocalDate from, LocalDate to) {
        List<Object> params = new ArrayList<>();
        StringBuilder sql = new StringBuilder("""
                select id, at, actor_name, action, entity, entity_id, detail, ip
                from audit_log where 1 = 1
                """);
        sql.append(filters(action, actor, q, from, to, params));
        sql.append(" order by at desc, id desc limit ? offset ?");
        params.add(limit);
        params.add(offset);
        return jdbc.query(sql.toString(), MAPPER, params.toArray());
    }

    public long count(String action, String actor, String q, LocalDate from, LocalDate to) {
        List<Object> params = new ArrayList<>();
        String sql = "select count(*) from audit_log where 1 = 1" + filters(action, actor, q, from, to, params);
        Long total = jdbc.queryForObject(sql, Long.class, params.toArray());
        return total == null ? 0 : total;
    }

    /** Actions distinctes, pour alimenter le filtre du journal. */
    public List<String> actions() {
        return jdbc.queryForList("select distinct action from audit_log order by action", String.class);
    }

    /**
     * Clauses communes aux lignes et au compteur : action exacte, agent,
     * recherche libre (action, agent, objet, identifiant, détail) et période.
     */
    private String filters(String action, String actor, String q, LocalDate from, LocalDate to,
                           List<Object> params) {
        StringBuilder sql = new StringBuilder();
        if (action != null && !action.isBlank()) {
            sql.append(" and action = ?");
            params.add(action.trim());
        }
        if (actor != null && !actor.isBlank()) {
            sql.append(" and lower(actor_name) like ?");
            params.add("%" + actor.trim().toLowerCase() + "%");
        }
        if (q != null && !q.isBlank()) {
            sql.append("""
                     and (action ilike ? or actor_name ilike ? or entity ilike ?
                          or entity_id ilike ? or detail ilike ?)
                    """);
            String like = "%" + q.trim() + "%";
            for (int i = 0; i < 5; i++) {
                params.add(like);
            }
        }
        if (from != null) {
            sql.append(" and at >= ?");
            params.add(Timestamp.from(from.atStartOfDay(zone).toInstant()));
        }
        if (to != null) {
            sql.append(" and at < ?");
            params.add(Timestamp.from(to.plusDays(1).atStartOfDay(zone).toInstant()));
        }
        return sql.toString();
    }
}
