package cd.regideso.goma.repo;

import cd.regideso.goma.web.Dto.BandView;
import cd.regideso.goma.web.Dto.TariffRequest;
import cd.regideso.goma.web.Dto.TariffView;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Repository
public class TariffRepo {

    private final JdbcTemplate jdbc;

    public TariffRepo(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<TariffView> findAll() {
        Map<UUID, List<BandView>> bands = bandsByTariff();
        return jdbc.query("""
                        select id, code, label, category, effective_from, fixed_fee, vat_rate, currency, active
                        from tariff
                        order by category, effective_from desc
                        """,
                (rs, i) -> new TariffView(
                        rs.getObject("id", UUID.class),
                        rs.getString("code"),
                        rs.getString("label"),
                        rs.getString("category"),
                        Jdbc.date(rs, "effective_from"),
                        rs.getBigDecimal("fixed_fee"),
                        rs.getBigDecimal("vat_rate"),
                        rs.getString("currency"),
                        rs.getBoolean("active"),
                        bands.getOrDefault(rs.getObject("id", UUID.class), List.of())));
    }

    private Map<UUID, List<BandView>> bandsByTariff() {
        Map<UUID, List<BandView>> result = new LinkedHashMap<>();
        jdbc.query("""
                        select tariff_id, from_m3, to_m3, price_per_m3
                        from tariff_band
                        order by tariff_id, band_order
                        """,
                rs -> {
                    UUID tariffId = rs.getObject("tariff_id", UUID.class);
                    result.computeIfAbsent(tariffId, k -> new ArrayList<>())
                            .add(new BandView(
                                    rs.getBigDecimal("from_m3"),
                                    rs.getBigDecimal("to_m3"),
                                    rs.getBigDecimal("price_per_m3")));
                });
        return result;
    }

    /** Grille en vigueur pour une catégorie à une date donnée. */
    public Optional<TariffView> effectiveFor(String category, LocalDate onDate) {
        List<UUID> ids = jdbc.query("""
                        select id from tariff
                        where category = ? and active and effective_from <= ?
                        order by effective_from desc
                        limit 1
                        """,
                (rs, i) -> rs.getObject(1, UUID.class), category, onDate);

        if (ids.isEmpty()) {
            return Optional.empty();
        }
        UUID id = ids.get(0);
        List<BandView> bands = jdbc.query("""
                        select from_m3, to_m3, price_per_m3 from tariff_band
                        where tariff_id = ? order by band_order
                        """,
                (rs, i) -> new BandView(
                        rs.getBigDecimal("from_m3"),
                        rs.getBigDecimal("to_m3"),
                        rs.getBigDecimal("price_per_m3")),
                id);

        return jdbc.query("""
                        select id, code, label, category, effective_from, fixed_fee, vat_rate, currency, active
                        from tariff where id = ?
                        """,
                (rs, i) -> new TariffView(
                        rs.getObject("id", UUID.class),
                        rs.getString("code"),
                        rs.getString("label"),
                        rs.getString("category"),
                        Jdbc.date(rs, "effective_from"),
                        rs.getBigDecimal("fixed_fee"),
                        rs.getBigDecimal("vat_rate"),
                        rs.getString("currency"),
                        rs.getBoolean("active"),
                        bands),
                id).stream().findFirst();
    }

    public UUID create(TariffRequest request) {
        UUID id = jdbc.queryForObject("""
                        insert into tariff (code, label, category, effective_from, fixed_fee, vat_rate)
                        values (?, ?, ?, ?, ?, ?)
                        returning id
                        """,
                (rs, i) -> rs.getObject(1, UUID.class),
                request.code(), request.label(), request.category(), request.effectiveFrom(),
                request.fixedFee() == null ? BigDecimal.ZERO : request.fixedFee(),
                request.vatRate() == null ? BigDecimal.ZERO : request.vatRate());

        int order = 0;
        for (BandView band : request.bands()) {
            order++;
            jdbc.update("""
                            insert into tariff_band (tariff_id, band_order, from_m3, to_m3, price_per_m3)
                            values (?, ?, ?, ?, ?)
                            """,
                    id, order, band.fromM3(), band.toM3(), band.pricePerM3());
        }
        return id;
    }

    public void deactivate(UUID id) {
        jdbc.update("update tariff set active = false where id = ?", id);
    }
}
