package cd.regideso.goma.web;

import cd.regideso.goma.security.Actor;
import cd.regideso.goma.security.AppUserPrincipal;
import cd.regideso.goma.service.ReadingService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/readings")
public class ReadingController {

    private final ReadingService service;
    private final Clock clock;

    public ReadingController(ReadingService service, Clock clock) {
        this.service = service;
        this.clock = clock;
    }

    @GetMapping
    public List<Dto.ReadingView> list(@AuthenticationPrincipal AppUserPrincipal principal,
                                      @RequestParam(required = false) UUID siteId,
                                      @RequestParam(required = false) Integer year,
                                      @RequestParam(required = false) Integer month,
                                      @RequestParam(required = false) String q) {
        return service.list(Actor.from(principal), siteId, year, month, q);
    }

    @GetMapping("/pending")
    public List<Dto.PendingReading> pending(@AuthenticationPrincipal AppUserPrincipal principal,
                                            @RequestParam(required = false) UUID siteId,
                                            @RequestParam(required = false) Integer year,
                                            @RequestParam(required = false) Integer month) {
        LocalDate today = LocalDate.now(clock);
        int y = year == null ? today.getYear() : year;
        int m = month == null ? today.getMonthValue() : month;
        return service.pending(Actor.from(principal), siteId, y, m);
    }

    @PostMapping
    public Dto.ReadingView create(@AuthenticationPrincipal AppUserPrincipal principal,
                                  @RequestBody Dto.ReadingRequest request) {
        return service.create(Actor.from(principal), request);
    }
}
