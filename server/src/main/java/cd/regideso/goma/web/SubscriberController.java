package cd.regideso.goma.web;

import cd.regideso.goma.security.Actor;
import cd.regideso.goma.security.AppUserPrincipal;
import cd.regideso.goma.service.SubscriberService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/subscribers")
public class SubscriberController {

    private final SubscriberService service;

    public SubscriberController(SubscriberService service) {
        this.service = service;
    }

    @GetMapping
    public Dto.Page<Dto.SubscriberView> search(@AuthenticationPrincipal AppUserPrincipal principal,
                                               @RequestParam(required = false) String q,
                                               @RequestParam(required = false) UUID siteId,
                                               @RequestParam(required = false) String status,
                                               @RequestParam(defaultValue = "0") int page,
                                               @RequestParam(defaultValue = "25") int size) {
        return service.search(Actor.from(principal), q, siteId, status, page, size);
    }

    /** Recherche au guichet par référence de carte. */
    @GetMapping("/lookup")
    public Dto.SubscriberView lookup(@AuthenticationPrincipal AppUserPrincipal principal,
                                     @RequestParam String reference) {
        return service.findByReference(Actor.from(principal), reference);
    }

    @GetMapping("/{id}")
    public Dto.SubscriberDetail detail(@AuthenticationPrincipal AppUserPrincipal principal,
                                       @PathVariable UUID id) {
        return service.detail(Actor.from(principal), id);
    }

    @PostMapping
    public Dto.SubscriberView create(@AuthenticationPrincipal AppUserPrincipal principal,
                                     @RequestBody Dto.SubscriberRequest request) {
        return service.create(Actor.from(principal), request);
    }

    @PutMapping("/{id}")
    public Dto.SubscriberView update(@AuthenticationPrincipal AppUserPrincipal principal,
                                     @PathVariable UUID id,
                                     @RequestBody Dto.SubscriberRequest request) {
        return service.update(Actor.from(principal), id, request);
    }
}
