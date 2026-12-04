package cd.regideso.goma.web;

import cd.regideso.goma.security.AppUserPrincipal;
import cd.regideso.goma.service.PaymentService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {

    private final PaymentService service;

    public PaymentController(PaymentService service) {
        this.service = service;
    }

    @PostMapping
    public Dto.ReceiptView pay(@AuthenticationPrincipal AppUserPrincipal principal,
                               @RequestBody Dto.PaymentRequest request) {
        return service.pay(cd.regideso.goma.security.Actor.from(principal), request);
    }

    @GetMapping("/{id}")
    public Dto.ReceiptView receipt(@AuthenticationPrincipal AppUserPrincipal principal,
                                   @PathVariable UUID id) {
        return service.receipt(cd.regideso.goma.security.Actor.from(principal), id);
    }

    @GetMapping
    public List<Dto.PaymentView> byInvoice(@AuthenticationPrincipal AppUserPrincipal principal,
                                           @RequestParam UUID invoiceId) {
        return service.byInvoice(cd.regideso.goma.security.Actor.from(principal), invoiceId);
    }
}
