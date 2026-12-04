package cd.regideso.goma.service;

import cd.regideso.goma.repo.InvoiceRepo;
import cd.regideso.goma.repo.InvoiceRepo.Line;
import cd.regideso.goma.repo.InvoiceRepo.NewInvoice;
import cd.regideso.goma.repo.InvoiceRepo.UnbilledReading;
import cd.regideso.goma.repo.SequenceRepo;
import cd.regideso.goma.repo.SiteRepo;
import cd.regideso.goma.repo.TariffRepo;
import cd.regideso.goma.security.Actor;
import cd.regideso.goma.web.ApiException;
import cd.regideso.goma.web.Dto.BandView;
import cd.regideso.goma.web.Dto.BillingRequest;
import cd.regideso.goma.web.Dto.BillingResult;
import cd.regideso.goma.web.Dto.TariffView;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Facturation par tranches marginales.
 *
 * Le prix du m³ dépend de la tranche atteinte : les premiers m³ sont facturés
 * au tarif bas, seuls les m³ suivants passent à la tranche supérieure. La
 * grille appliquée est celle en vigueur à la date d'émission, et ses lignes
 * sont recopiées dans la facture : une facture émise ne change jamais.
 */
@Service
public class BillingService {

    public record Breakdown(BigDecimal water, BigDecimal fixed, BigDecimal vat, BigDecimal total,
                            List<Line> lines) {
    }

    private static final BigDecimal HUNDRED = new BigDecimal("100");

    private final InvoiceRepo invoices;
    private final TariffRepo tariffs;
    private final SequenceRepo sequences;
    private final SiteRepo sites;
    private final ReadingService readingService;
    private final AuditService audit;
    private final AccountingService accounting;
    private final Clock clock;

    public BillingService(InvoiceRepo invoices, TariffRepo tariffs, SequenceRepo sequences, SiteRepo sites,
                          ReadingService readingService, AuditService audit, AccountingService accounting,
                          Clock clock) {
        this.invoices = invoices;
        this.tariffs = tariffs;
        this.sequences = sequences;
        this.sites = sites;
        this.readingService = readingService;
        this.audit = audit;
        this.accounting = accounting;
        this.clock = clock;
    }

    /** Décompose un volume selon les tranches d'une grille. */
    public static Breakdown price(TariffView tariff, BigDecimal volume) {
        List<Line> lines = new ArrayList<>();
        BigDecimal water = BigDecimal.ZERO;
        BigDecimal remaining = volume.max(BigDecimal.ZERO);

        for (BandView band : tariff.bands()) {
            if (remaining.signum() == 0) {
                break;
            }
            BigDecimal lower = band.fromM3().subtract(BigDecimal.ONE);
            BigDecimal capacity = band.toM3() == null ? remaining : band.toM3().subtract(lower);
            BigDecimal quantity = remaining.min(capacity.max(BigDecimal.ZERO));
            if (quantity.signum() <= 0) {
                continue;
            }

            BigDecimal amount = quantity.multiply(band.pricePerM3()).setScale(2, RoundingMode.HALF_UP);
            String upper = band.toM3() == null
                    ? "au-delà de " + band.fromM3().stripTrailingZeros().toPlainString()
                    : band.toM3().stripTrailingZeros().toPlainString();
            lines.add(new Line("Tranche " + band.fromM3().stripTrailingZeros().toPlainString() + "–" + upper + " m³",
                    quantity, band.pricePerM3(), amount));

            water = water.add(amount);
            remaining = remaining.subtract(quantity);
        }

        BigDecimal fixed = tariff.fixedFee() == null ? BigDecimal.ZERO : tariff.fixedFee();
        if (fixed.signum() > 0) {
            lines.add(new Line("Redevance fixe", BigDecimal.ONE, fixed, fixed));
        }

        BigDecimal vatRate = tariff.vatRate() == null ? BigDecimal.ZERO : tariff.vatRate();
        BigDecimal vat = water.add(fixed).multiply(vatRate).divide(HUNDRED, 2, RoundingMode.HALF_UP);
        if (vat.signum() > 0) {
            lines.add(new Line("TVA " + vatRate.stripTrailingZeros().toPlainString() + " %",
                    BigDecimal.ONE, vat, vat));
        }

        return new Breakdown(water, fixed, vat, water.add(fixed).add(vat), lines);
    }

    /** Émet les factures du mois en cours à partir des relevés saisis. */
    @Transactional
    public BillingResult run(Actor actor, BillingRequest request) {
        actor.requireBill();

        LocalDate today = LocalDate.now(clock);
        int year = request.year() != null ? request.year() : today.getYear();
        int month = request.month() != null ? request.month() : today.getMonthValue();
        return runAt(actor, year, month, request.siteId(), today);
    }

    /**
     * Émission datée, réservée au rattrapage d'un mois passé : la facture
     * porte la date réelle d'émission, jamais une date choisie par le guichet.
     */
    @Transactional
    public BillingResult runAt(Actor actor, int year, int month, UUID requestedSite, LocalDate issuedOn) {
        actor.requireBill();

        if (month < 1 || month > 12) {
            throw ApiException.badRequest("billing.badPeriod", "Période invalide");
        }
        accounting.requireOpenPeriod(year, month);

        UUID siteFilter = actor.siteFilter(requestedSite);
        List<UnbilledReading> candidates = invoices.unbilled(year, month, siteFilter);

        int issued = 0;
        int skipped = 0;
        BigDecimal total = BigDecimal.ZERO;
        List<String> messages = new ArrayList<>();

        LocalDate dueOn = issuedOn.plusDays(30);

        for (UnbilledReading reading : candidates) {
            TariffView tariff = tariffs.effectiveFor(reading.category(), issuedOn).orElse(null);
            if (tariff == null) {
                skipped++;
                messages.add("tariff.missing:" + reading.category());
                continue;
            }

            Breakdown breakdown = price(tariff, reading.volume());
            if (breakdown.total().signum() == 0) {
                skipped++;
                continue;
            }

            String periodKey = String.format("%04d%02d", year, month);
            String number = nextNumber(reading.siteId(), "FAC", "FAC", periodKey);

            invoices.insert(number, new NewInvoice(
                    reading.subscriberId(), reading.readingId(), reading.siteId(), year, month,
                    reading.volume(), breakdown.water(), breakdown.fixed(), breakdown.vat(),
                    breakdown.total(), issuedOn, dueOn, breakdown.lines()));

            issued++;
            total = total.add(breakdown.total());
        }

        audit.log(actor, "FACTURATION_LANCEE", "invoice", year + "-" + month,
                issued + " facture(s) émise(s), " + skipped + " ignorée(s), total "
                        + total.toPlainString() + " CDF");

        int withoutReading = readingService
                .pending(actor, siteFilter, year, month).size();

        return new BillingResult(issued, skipped, withoutReading, total,
                String.format("%04d-%02d", year, month), messages);
    }

    private String nextNumber(UUID siteId, String kind, String prefix, String periodKey) {
        String siteCode = sites.codeOf(siteId);
        int sequence = sequences.next(siteId, kind, periodKey);
        return String.format("%s-%s-%s-%05d", prefix, siteCode, periodKey, sequence);
    }
}
