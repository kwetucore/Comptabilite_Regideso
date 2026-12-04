package cd.regideso.goma.repo;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.Optional;

/**
 * Réglages modifiables depuis l'application (compte expéditeur des courriels).
 * Les valeurs sensibles y sont stockées chiffrées, jamais en clair.
 */
@Repository
public class SettingRepo {

    private final JdbcTemplate jdbc;

    public SettingRepo(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<String> get(String key) {
        return jdbc.query("select value from app_setting where key = ?",
                (rs, i) -> rs.getString(1), key).stream().findFirst();
    }

    public void put(String key, String value) {
        jdbc.update("""
                insert into app_setting (key, value, updated_at)
                values (?, ?, now())
                on conflict (key) do update
                set value = excluded.value, updated_at = now()
                """, key, value);
    }
}
