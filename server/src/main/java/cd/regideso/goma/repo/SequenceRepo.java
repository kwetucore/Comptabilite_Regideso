package cd.regideso.goma.repo;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.UUID;

/**
 * Numérotation continue des factures et des reçus.
 *
 * L'incrément est un upsert atomique : deux guichets qui encaissent au même
 * moment obtiennent deux numéros distincts, jamais de doublon ni de trou.
 */
@Repository
public class SequenceRepo {

    private final JdbcTemplate jdbc;

    public SequenceRepo(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public int next(UUID siteId, String kind, String periodKey) {
        Integer value = jdbc.queryForObject("""
                insert into document_sequence (site_id, kind, period_key, last_value)
                values (?, ?, ?, 1)
                on conflict (site_id, kind, period_key)
                    do update set last_value = document_sequence.last_value + 1
                returning last_value
                """,
                Integer.class, siteId, kind, periodKey);
        return value == null ? 1 : value;
    }
}
