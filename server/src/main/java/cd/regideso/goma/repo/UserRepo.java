package cd.regideso.goma.repo;

import cd.regideso.goma.web.Dto.UserRequest;
import cd.regideso.goma.web.Dto.UserView;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public class UserRepo {

    private static final String SELECT = """
            select u.id, u.username, u.full_name, u.email, u.role, u.site_id, u.active,
                   u.must_change_password, u.totp_enabled, u.locked_until, u.last_login_at,
                   s.code as site_code, s.name as site_name
            from app_user u
            left join service_site s on s.id = u.site_id
            """;

    private static final RowMapper<UserView> MAPPER = (rs, i) -> new UserView(
            rs.getObject("id", UUID.class),
            rs.getString("username"),
            rs.getString("full_name"),
            rs.getString("email"),
            rs.getString("role"),
            rs.getObject("site_id", UUID.class),
            rs.getString("site_code"),
            rs.getString("site_name"),
            rs.getBoolean("active"),
            rs.getBoolean("must_change_password"),
            rs.getBoolean("totp_enabled"),
            Jdbc.instant(rs, "locked_until") != null
                    && Jdbc.instant(rs, "locked_until").isAfter(java.time.Instant.now()),
            Jdbc.instant(rs, "locked_until"),
            Jdbc.instant(rs, "last_login_at"));

    private final JdbcTemplate jdbc;

    public UserRepo(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<UserView> findAll() {
        return jdbc.query(SELECT + " order by u.username", MAPPER);
    }

    public Optional<UserView> findById(UUID id) {
        return jdbc.query(SELECT + " where u.id = ?", MAPPER, id).stream().findFirst();
    }

    public boolean usernameExists(String username) {
        Integer count = jdbc.queryForObject(
                "select count(*) from app_user where lower(username) = lower(?)", Integer.class, username);
        return count != null && count > 0;
    }

    public boolean emailExists(String email, UUID excluding) {
        Integer count = jdbc.queryForObject(
                "select count(*) from app_user where lower(email) = lower(?) and (?::uuid is null or id <> ?::uuid)",
                Integer.class, email, excluding, excluding);
        return count != null && count > 0;
    }

    /**
     * Un compte créé par l'administration reçoit un mot de passe temporaire :
     * il doit être remplacé dès la première connexion.
     */
    public UUID create(UserRequest request, String passwordHash, String role) {
        return jdbc.queryForObject("""
                insert into app_user (username, full_name, password_hash, role, site_id, active, email,
                                      must_change_password, password_changed_at)
                values (?, ?, ?, ?, ?, coalesce(?, true), ?, true, now())
                returning id
                """,
                (rs, i) -> rs.getObject(1, UUID.class),
                request.username().trim(), request.fullName(), passwordHash, role,
                request.siteId(), request.active(), blankToNull(request.email()));
    }

    public void update(UUID id, UserRequest request, String role) {
        jdbc.update("""
                update app_user
                set full_name = ?, role = ?, site_id = ?, active = coalesce(?, active), email = ?
                where id = ?
                """,
                request.fullName(), role, request.siteId(), request.active(),
                blankToNull(request.email()), id);
    }

    public void deactivate(UUID id) {
        jdbc.update("update app_user set active = false where id = ?", id);
    }

    public void touchLogin(UUID id) {
        jdbc.update("update app_user set last_login_at = now() where id = ?", id);
    }

    public long countActiveAdmins() {
        Long count = jdbc.queryForObject(
                "select count(*) from app_user where role = 'ADMIN' and active", Long.class);
        return count == null ? 0 : count;
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
