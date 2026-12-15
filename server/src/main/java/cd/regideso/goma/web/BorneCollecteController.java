package cd.regideso.goma.web;

import cd.regideso.goma.repo.BorneDailyCollecteRepo;
import cd.regideso.goma.repo.BorneWeeklyCollecteRepo;
import cd.regideso.goma.repo.SubscriberRepo;
import cd.regideso.goma.security.Actor;
import cd.regideso.goma.security.AppUserPrincipal;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/bornes/collecte")
public class BorneCollecteController {

    private final BorneWeeklyCollecteRepo repo;
    private final BorneDailyCollecteRepo dailyRepo;
    private final SubscriberRepo subscribers;

    public BorneCollecteController(BorneWeeklyCollecteRepo repo, BorneDailyCollecteRepo dailyRepo, SubscriberRepo subscribers) {
        this.repo = repo;
        this.dailyRepo = dailyRepo;
        this.subscribers = subscribers;
    }

    @GetMapping
    public List<Dto.BorneWeeklyCollecteView> list(@AuthenticationPrincipal AppUserPrincipal principal,
                                                  @RequestParam(required = false) UUID siteId,
                                                  @RequestParam(required = false) Integer year,
                                                  @RequestParam(required = false) Integer month,
                                                  @RequestParam(required = false) UUID subscriberId) {
        Actor actor = Actor.from(principal);
        UUID effectiveSite = actor.siteFilter(siteId);
        return repo.list(effectiveSite, year, month, subscriberId);
    }

    @PostMapping
    public Dto.BorneWeeklyCollecteView save(@AuthenticationPrincipal AppUserPrincipal principal,
                                           @RequestBody Dto.BorneWeeklyCollecteRequest request) {
        Actor actor = Actor.from(principal);
        var sub = subscribers.findById(request.subscriberId())
                .orElseThrow(() -> new ApiException(org.springframework.http.HttpStatus.NOT_FOUND, "subscriber.notFound", "Abonné introuvable"));
        actor.requireAccessTo(sub.siteId());
        LocalDate collectedOn = request.collectedOn() != null ? request.collectedOn() : LocalDate.now();
        return repo.upsert(request.subscriberId(), request.periodYear(), request.periodMonth(),
                request.week(), request.currentIndex(), collectedOn, actor.id())
                .orElseThrow(() -> new ApiException(org.springframework.http.HttpStatus.INTERNAL_SERVER_ERROR, "collecte.saveFailed", "Échec de l'enregistrement"));
    }

    @GetMapping("/daily")
    public List<Dto.BorneDailyCollecteView> daily(@AuthenticationPrincipal AppUserPrincipal principal,
                                                  @RequestParam(required = false) UUID siteId,
                                                  @RequestParam(required = false) LocalDate date,
                                                  @RequestParam(required = false) UUID subscriberId) {
        Actor actor = Actor.from(principal);
        UUID effectiveSite = actor.siteFilter(siteId);
        return dailyRepo.list(effectiveSite, date, subscriberId);
    }

    @PostMapping("/daily")
    public Dto.BorneDailyCollecteView saveDaily(@AuthenticationPrincipal AppUserPrincipal principal,
                                               @RequestBody Dto.BorneDailyCollecteRequest request) {
        Actor actor = Actor.from(principal);
        var sub = subscribers.findById(request.subscriberId())
                .orElseThrow(() -> new ApiException(org.springframework.http.HttpStatus.NOT_FOUND, "subscriber.notFound", "Abonné introuvable"));
        actor.requireAccessTo(sub.siteId());
        LocalDate d = request.collectDate() != null ? request.collectDate() : LocalDate.now();
        BigDecimal prev = request.previousIndex();
        if (prev == null) {
            // fallback: last reading before this date
            prev = BigDecimal.ZERO;
        }
        return dailyRepo.upsert(request.subscriberId(), d, request.currentIndex(), prev, actor.id())
                .orElseThrow(() -> new ApiException(org.springframework.http.HttpStatus.INTERNAL_SERVER_ERROR, "collecte.saveFailed", "Échec de l'enregistrement"));
    }
}