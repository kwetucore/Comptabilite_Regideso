package cd.regideso.goma.repo;

import cd.regideso.goma.web.Dto.SiteRequest;
import cd.regideso.goma.web.Dto.SiteView;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public class SiteRepo {

    private static final String SELECT = """
            select s.id, s.code, s.name, s.address, s.phone, s.active,
                   (select count(*) from subscriber sub where sub.site_id = s.id and sub.status <> 'RESILIE') as subscribers
            from service_site s
            """;

    private static final RowMapper<SiteView> MAPPER = (rs, i) -> new SiteView(
            rs.getObject("id", UUID.class),
            rs.getString("code"),
            rs.getString("name"),
            rs.getString("address"),
            rs.getString("phone"),
            rs.getBoolean("active"),
            rs.getLong("subscribers"));

    private final JdbcTemplate jdbc;

    public SiteRepo(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<SiteView> findAll() {
        return jdbc.query(SELECT + " order by s.code", MAPPER);
    }

    public Optional<SiteView> findById(UUID id) {
        List<SiteView> rows = jdbc.query(SELECT + " where s.id = ?", MAPPER, id);
        return rows.stream().findFirst();
    }

    public Optional<SiteView> findByCode(String code) {
        List<SiteView> rows = jdbc.query(SELECT + " where upper(s.code) = upper(?)", MAPPER, code);
        return rows.stream().findFirst();
    }

    public UUID create(SiteRequest request) {
        return jdbc.queryForObject("""
                insert into service_site (code, name, address, phone, active)
                values (upper(?), ?, ?, ?, coalesce(?, true))
                returning id
                """,
                (rs, i) -> rs.getObject(1, UUID.class),
                request.code(), request.name(), request.address(), request.phone(), request.active());
    }

    public void update(UUID id, SiteRequest request) {
        jdbc.update("""
                update service_site
                set code = upper(?), name = ?, address = ?, phone = ?, active = coalesce(?, active)
                where id = ?
                """,
                request.code(), request.name(), request.address(), request.phone(), request.active(), id);
    }

    public String codeOf(UUID siteId) {
        return jdbc.queryForObject("select code from service_site where id = ?", String.class, siteId);
    }
}
