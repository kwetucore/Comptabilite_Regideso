package cd.regideso.goma.security;

import cd.regideso.goma.domain.Role;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.UUID;

@Service
public class DbUserDetailsService implements UserDetailsService {

    private final JdbcTemplate jdbc;

    public DbUserDetailsService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public AppUserPrincipal loadUserByUsername(String username) {
        List<AppUserPrincipal> found = jdbc.query("""
                select u.id, u.username, u.password_hash, u.full_name, u.role, u.active,
                       s.id as site_id, s.code as site_code, s.name as site_name
                from app_user u
                left join service_site s on s.id = u.site_id
                where lower(u.username) = lower(?) or lower(coalesce(u.email, '')) = lower(?)
                order by (lower(u.username) = lower(?)) desc
                limit 1
                """,
                (rs, i) -> new AppUserPrincipal(
                        rs.getObject("id", UUID.class),
                        rs.getString("username"),
                        rs.getString("password_hash"),
                        rs.getString("full_name"),
                        Role.valueOf(rs.getString("role")),
                        rs.getObject("site_id", UUID.class),
                        rs.getString("site_code"),
                        rs.getString("site_name"),
                        rs.getBoolean("active")),
                username, username, username);

        if (found.isEmpty()) {
            throw new UsernameNotFoundException("Utilisateur inconnu");
        }
        return found.get(0);
    }
}
