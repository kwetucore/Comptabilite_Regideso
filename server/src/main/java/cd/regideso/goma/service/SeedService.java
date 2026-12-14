package cd.regideso.goma.service;

import cd.regideso.goma.config.AppProperties;
import cd.regideso.goma.repo.InvoiceRepo;
import cd.regideso.goma.repo.PaymentRepo;
import cd.regideso.goma.repo.ReadingRepo;
import cd.regideso.goma.repo.SequenceRepo;
import cd.regideso.goma.repo.SiteRepo;
import cd.regideso.goma.repo.SubscriberRepo;
import cd.regideso.goma.security.Actor;
import cd.regideso.goma.web.Dto;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;

/**
 * Comptes du personnel et jeu de démonstration.
 *
 * Les comptes sont créés uniquement sur une base vide. Les mots de passe
 * initiaux doivent être changés à la première connexion (écran Utilisateurs).
 * Le jeu de démonstration est désactivé en production (app.demo-data=false).
 */
@Component
public class SeedService implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(SeedService.class);
    private static final DateTimeFormatter DAY = DateTimeFormatter.BASIC_ISO_DATE;

    private record DemoPerson(String name, String phone, String address, String category) {
    }

    private static final List<DemoPerson> DEMO_PEOPLE = List.of(
            new DemoPerson("Kavira Nyamwisi", "+243 97 100 2101", "Katindo, avenue des Volcans 12", "MENAGE"),
            new DemoPerson("Bahati Mumbere", "+243 97 100 2102", "Keshero, avenue du Lac 44", "MENAGE"),
            new DemoPerson("Espérance Kahindo", "+243 99 100 2103", "Karisimbi, avenue Kanyamuhanga 8", "MENAGE"),
            new DemoPerson("Jean-Pierre Kambale", "+243 97 100 2104", "Katindo, rue Gambela 21", "COMMERCE"),
            new DemoPerson("Merveille Bisimwa", "+243 99 100 2105", "Keshero, avenue Goma 3", "MENAGE"),
            new DemoPerson("Faustin Muhindo", "+243 97 100 2106", "Aéroport, avenue de la Paix 67", "MENAGE"),
            new DemoPerson("Nadine Mwamba", "+243 85 100 2107", "Goma, avenue du Lac 90", "MENAGE"),
            new DemoPerson("Didier Kasereka", "+243 97 100 2108", "Katindo, avenue Léopold 15", "MENAGE"),
            new DemoPerson("Alice Kavira", "+243 99 100 2109", "Karisimbi, avenue des Écoles 4", "INSTITUTION"),
            new DemoPerson("Patrick Paluku", "+243 97 100 2110", "Keshero, avenue Kivu 29", "MENAGE"),
            new DemoPerson("Grâce Kahambu", "+243 85 100 2111", "Goma, rue du Marché 12", "COMMERCE"),
            new DemoPerson("Emmanuel Katsuva", "+243 97 100 2112", "Aéroport, avenue Kabale 5", "MENAGE"),
            new DemoPerson("Josiane Nsimire", "+243 99 100 2113", "Katindo, avenue Kasinga 33", "MENAGE"),
            new DemoPerson("Serge Kambale", "+243 97 100 2114", "Karisimbi, avenue Munyaga 9", "MENAGE"),
            new DemoPerson("Chantal Masika", "+243 85 100 2115", "Goma, avenue Sake 41", "MENAGE"),
            new DemoPerson("Olivier Kakule", "+243 97 100 2116", "Keshero, avenue Butembo 18", "COMMERCE"),
            new DemoPerson("Béatrice Furaha", "+243 99 100 2117", "Katindo, avenue Rutshuru 7", "MENAGE"),
            new DemoPerson("Moïse Sifa", "+243 97 100 2118", "Aéroport, avenue Nyiragongo 2", "MENAGE"),
            new DemoPerson("Rachel Mwamini", "+243 85 100 2119", "Goma, rue des Écoles 26", "MENAGE"),
            new DemoPerson("Aimé Baraka", "+243 97 100 2120", "Karisimbi, avenue Virunga 55", "BORNE_FONTAINE"),
            new DemoPerson("Sarah Kiza", "+243 99 100 2121", "Keshero, avenue Mugunga 11", "MENAGE"),
            new DemoPerson("Daddy Mumbere", "+243 97 100 2122", "Katindo, avenue Katoyi 30", "MENAGE"),
            new DemoPerson("Esther Byamungu", "+243 85 100 2123", "Goma, avenue Kanyamuhanga 70", "INSTITUTION"),
            new DemoPerson("Gédéon Muhindo", "+243 97 100 2124", "Aéroport, avenue Ndosho 6", "MENAGE"));

    private record Staff(String username, String password, String fullName, String role, String siteCode,
                         String email) {
    }

    /**
     * Comptes de départ. L'adresse courriel sert aussi d'identifiant de
     * connexion : elle doit rester unique pour chaque agent.
     */
    private static final List<Staff> STAFF = List.of(
            new Staff("admin", "Admin@2026", "Badaga Steven", "ADMIN", null, "badagaclass@gmail.com"),
            new Staff("chef.goma", "ChefGoma@2026", "Chef d'agence de Goma", "CHEF_AGENCE", "GOM",
                    "chef.goma@regideso.cd"),
            new Staff("caisse.goma", "CaisseGoma@2026", "Caissière — Goma", "CAISSIER", "GOM",
                    "caisse.goma@regideso.cd"),
            new Staff("caisse.keshero", "CaisseKeshero@2026", "Caissier — Keshero", "CAISSIER", "KES",
                    "caisse.keshero@regideso.cd"),
            new Staff("recettes", "Recettes@2026", "Chef des recettes", "CHEF_RECETTES", null,
                    "recettes@regideso.cd"),
            new Staff("finance", "Finance@2026", "Responsable financier", "FINANCE", null,
                    "finance@regideso.cd"),
            new Staff("coord.finance", "CoordFinance@2026", "Coordinateur de finance",
                    "COORDINATEUR_FINANCE", null, "coord.finance@regideso.cd"),
            new Staff("chef.keshero", "ChefKeshero@2026", "Chef d'agence de Keshero", "CHEF_AGENCE", "KES",
                    "chef.keshero@regideso.cd"),
            new Staff("chef.aeroport", "ChefAeroport@2026", "Chef d'agence de l'Aéroport", "CHEF_AGENCE", "AER",
                    "chef.aeroport@regideso.cd"),
            new Staff("chef.katindo", "ChefKatindo@2026", "Chef d'agence de Katindo", "CHEF_AGENCE", "KAT",
                    "chef.katindo@regideso.cd"),
            new Staff("chef.karisimbi", "ChefKarisimbi@2026", "Chef d'agence de Karisimbi", "CHEF_AGENCE", "KAR",
                    "chef.karisimbi@regideso.cd"),
            new Staff("caisse.aeroport", "CaisseAeroport@2026", "Caissier — Aéroport", "CAISSIER", "AER",
                    "caisse.aeroport@regideso.cd"),
            new Staff("caisse.katindo", "CaisseKatindo@2026", "Caissier — Katindo", "CAISSIER", "KAT",
                    "caisse.katindo@regideso.cd"),
            new Staff("caisse.karisimbi", "CaisseKarisimbi@2026", "Caissier — Karisimbi", "CAISSIER", "KAR",
                    "caisse.karisimbi@regideso.cd"),
            new Staff("caisse.bureau", "CaisseBureau@2026", "Caissier — Bureau central", "CAISSIER", "BCE",
                    "caisse.bureau@regideso.cd"),
            new Staff("admin.backup", "AdminBackup@2026", "Administrateur de secours", "ADMIN", null,
                    "admin.backup@regideso.cd"),
            new Staff("chef.ndosho", "ChefNdosho@2026", "Chef d'agence de Ndosho", "CHEF_AGENCE", "NDO",
                    "chef.ndosho@regideso.cd"),
            new Staff("caisse.ndosho", "CaisseNdosho@2026", "Caissier — Ndosho", "CAISSIER", "NDO",
                    "caisse.ndosho@regideso.cd"),
            new Staff("chef.csp", "ChefClientsSpeciaux@2026", "Chef d'agence de Clients spéciaux", "CHEF_AGENCE", "CSP",
                    "chef.csp@regideso.cd"),
            new Staff("caisse.csp", "CaisseClientsSpeciaux@2026", "Caissier — Clients spéciaux", "CAISSIER", "CSP",
                    "caisse.csp@regideso.cd"),
            new Staff("directeur", "ChefDirection@2026", "Directeur Général", "DIRECTEUR", null,
                    "directeur@regideso.cd"));

    private final JdbcTemplate jdbc;
    private final PasswordEncoder encoder;
    private final AppProperties properties;
    private final SiteRepo sites;
    private final SubscriberRepo subscribers;
    private final ReadingRepo readings;
    private final InvoiceRepo invoices;
    private final PaymentRepo payments;
    private final SequenceRepo sequences;
    private final ReadingService readingService;
    private final BillingService billingService;
    private final Clock clock;

    /** Caissier utilisé pour dater les encaissements de démonstration. */
    private UUID demoCashierId;

    public SeedService(JdbcTemplate jdbc, PasswordEncoder encoder, AppProperties properties,
                       SiteRepo sites, SubscriberRepo subscribers, ReadingRepo readings, InvoiceRepo invoices,
                       PaymentRepo payments, SequenceRepo sequences, ReadingService readingService,
                       BillingService billingService, Clock clock) {
        this.jdbc = jdbc;
        this.encoder = encoder;
        this.properties = properties;
        this.sites = sites;
        this.subscribers = subscribers;
        this.readings = readings;
        this.invoices = invoices;
        this.payments = payments;
        this.sequences = sequences;
        this.readingService = readingService;
        this.billingService = billingService;
        this.clock = clock;
    }

    @Override
    public void run(ApplicationArguments args) {
        seedStaff();
        if (properties.demoData()) {
            seedDemo();
        }
    }

    private void seedStaff() {
        Long count = jdbc.queryForObject("select count(*) from app_user", Long.class);
        if (count != null && count > 0) {
            return;
        }

        for (Staff staff : STAFF) {
            UUID siteId = staff.siteCode() == null
                    ? null
                    : sites.findByCode(staff.siteCode()).map(site -> site.id()).orElse(null);

            jdbc.update("""
                    insert into app_user (username, full_name, password_hash, role, site_id, email)
                    values (?, ?, ?, ?, ?, ?)
                    """,
                    staff.username(), staff.fullName(), encoder.encode(staff.password()), staff.role(), siteId,
                    staff.email());
        }
        log.info("Comptes du personnel créés : {}", STAFF.stream().map(Staff::username).toList());
    }

    private void seedDemo() {
        Long count = jdbc.queryForObject("select count(*) from subscriber", Long.class);
        if (count != null && count > 0) {
            return;
        }

        List<Dto.SiteView> allSites = sites.findAll();
        if (allSites.size() < 6) {
            log.warn("Sites de référence absents : jeu de démonstration ignoré");
            return;
        }

        this.demoCashierId = jdbc.query("select id from app_user where username = 'caisse.goma'",
                (rs, i) -> rs.getObject(1, UUID.class)).stream().findFirst().orElse(null);

        if (demoCashierId == null) {
            log.warn("Caissier de démonstration absent : jeu de démonstration ignoré");
            return;
        }

        for (int index = 0; index < DEMO_PEOPLE.size(); index++) {
            DemoPerson person = DEMO_PEOPLE.get(index);
            Dto.SiteView site = allSites.get(index % allSites.size());
            String reference = subscribers.nextReference(site.code());

            subscribers.create(new Dto.SubscriberRequest(
                    reference, person.name(), person.phone(), person.address(), person.category(),
                    site.id(), "CPT-" + (100000 + index * 37), BigDecimal.valueOf(1200 + index * 13L),
                    "ACTIF", "Abonné de démonstration",
                    person.address().split(",")[0].trim(), "Goma", "15", "PRIVE"));

            seedHistory(reference);
        }

        log.info("Jeu de démonstration créé : {} abonnés et deux mois d'historique", DEMO_PEOPLE.size());
    }

    /** Deux mois clos : relevés, factures, puis une partie des encaissements. */
    private void seedHistory(String reference) {
        YearMonth current = YearMonth.now(clock);
        UUID subscriberId = subscribers.findByReference(reference)
                .orElseThrow().id();

        for (int back = 2; back >= 1; back--) {
            YearMonth period = current.minusMonths(back);
            LocalDate readOn = period.atEndOfMonth();

            BigDecimal previous = readings.previousIndex(subscriberId, period.getYear(), period.getMonthValue());
            BigDecimal volume = BigDecimal.valueOf(4 + Math.abs((reference + period).hashCode()) % 34);
            BigDecimal currentIndex = previous.add(volume);

            readingService.create(Actor.system(), new Dto.ReadingRequest(
                    subscriberId, currentIndex, readOn, period.getYear(), period.getMonthValue(), "RELEVE"));
        }

        for (int back = 2; back >= 1; back--) {
            YearMonth period = current.minusMonths(back);
            billingService.runAt(Actor.system(), period.getYear(), period.getMonthValue(), null,
                    period.atEndOfMonth());
        }

        int offset = 0;
        for (int back = 2; back >= 1; back--) {
            YearMonth period = current.minusMonths(back);
            LocalDate paidOn = period.plusMonths(1).atDay(Math.min(6 + (offset % 9), period.plusMonths(1).lengthOfMonth()));

            for (Dto.InvoiceView invoice : invoices.page(null, null, "UNPAID",
                    period.getYear(), period.getMonthValue(), 500, 0).items()) {

                if (!invoice.subscriberReference().equals(reference)) {
                    continue;
                }

                int seed = Math.abs(invoice.number().hashCode());
                if (seed % 9 == 0) {
                    continue; // reste impayée : alimente les impayés et les relances
                }

                BigDecimal amount = seed % 4 == 0
                        ? invoice.total().multiply(new BigDecimal("0.5")).setScale(2, java.math.RoundingMode.HALF_UP)
                        : invoice.total();
                String method = seed % 5 == 0 ? "MOBILE_MONEY" : "ESPECES";

                String receipt = String.format("REC-%s-%s-%05d", invoice.siteCode(),
                        paidOn.format(DAY), sequences.next(invoice.siteId(), "REC", paidOn.format(DAY)));

                UUID paymentId = payments.insert(receipt, invoice.id(),
                        invoice.siteId(), amount, method, invoice.subscriberName(), demoCashierId, paidOn,
                        "demo-" + invoice.id() + "-" + seed);

                invoices.addPayment(invoice.id(), amount);
                log.debug("Encaissement de démonstration {}", paymentId);
            }
            offset++;
        }
    }
}
