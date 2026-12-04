package cd.regideso.goma.web;

import cd.regideso.goma.security.Actor;
import cd.regideso.goma.security.AppUserPrincipal;
import cd.regideso.goma.service.ReportService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api")
public class ReportController {

    private final ReportService service;

    public ReportController(ReportService service) {
        this.service = service;
    }

    @GetMapping("/dashboard")
    public Dto.Dashboard dashboard(@AuthenticationPrincipal AppUserPrincipal principal) {
        return service.dashboard(Actor.from(principal));
    }

    @GetMapping("/reports/period")
    public Dto.PeriodReport period(@AuthenticationPrincipal AppUserPrincipal principal,
                                   @RequestParam(required = false) Integer year,
                                   @RequestParam(required = false) Integer month) {
        return service.period(Actor.from(principal), year, month);
    }

    @GetMapping("/reports/arrears")
    public List<Dto.ArrearsRow> arrears(@AuthenticationPrincipal AppUserPrincipal principal,
                                        @RequestParam(defaultValue = "25") int limit) {
        return service.arrears(Actor.from(principal), Math.min(Math.max(limit, 1), 200));
    }

    @GetMapping("/reports/daily")
    public Dto.DailyReport daily(@AuthenticationPrincipal AppUserPrincipal principal,
                                 @RequestParam(required = false)
                                 @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                                 @RequestParam(required = false) UUID siteId) {
        return service.daily(Actor.from(principal), date, siteId);
    }

    @GetMapping("/cash/sessions")
    public List<Dto.CashSessionView> sessions(@AuthenticationPrincipal AppUserPrincipal principal) {
        return service.sessions(Actor.from(principal));
    }

    @PostMapping("/cash/close")
    public Dto.CashSessionView close(@AuthenticationPrincipal AppUserPrincipal principal,
                                     @RequestParam(required = false)
                                     @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                                     @RequestParam(required = false) UUID siteId,
                                     @RequestBody Dto.CloseCashRequest request) {
        return service.closeCash(Actor.from(principal), date, siteId, request);
    }
}
