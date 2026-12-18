package com.mednexus.laboratory;

import com.mednexus.common.PageResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/lab")
@RequiredArgsConstructor
public class LabController {

    private static final String VIEW = "hasAnyRole('INSTITUTION_ADMIN','DOCTOR','NURSE','LAB_TECHNICIAN')";
    private static final String MANAGE_CATALOG = "hasAnyRole('INSTITUTION_ADMIN','LAB_TECHNICIAN')";
    private static final String COLLECT = "hasAnyRole('LAB_TECHNICIAN','NURSE')";
    private static final String CANCEL = "hasAnyRole('DOCTOR','LAB_TECHNICIAN')";

    private final LabService service;

    // ---------- catalog ----------

    @GetMapping("/tests")
    @PreAuthorize(VIEW)
    public List<LabDto.TestResponse> tests(@RequestParam(defaultValue = "false") boolean includeInactive) {
        return service.listTests(includeInactive);
    }

    @PostMapping("/tests")
    @PreAuthorize(MANAGE_CATALOG)
    @ResponseStatus(HttpStatus.CREATED)
    public LabDto.TestResponse createTest(@Valid @RequestBody LabDto.TestRequest req) {
        return service.createTest(req);
    }

    @PutMapping("/tests/{id}")
    @PreAuthorize(MANAGE_CATALOG)
    public LabDto.TestResponse updateTest(@PathVariable Long id, @Valid @RequestBody LabDto.TestRequest req) {
        return service.updateTest(id, req);
    }

    @PatchMapping("/tests/{id}/active")
    @PreAuthorize(MANAGE_CATALOG)
    public LabDto.TestResponse setTestActive(@PathVariable Long id, @RequestParam boolean value) {
        return service.setTestActive(id, value);
    }

    @PostMapping("/tests/seed-defaults")
    @PreAuthorize(MANAGE_CATALOG)
    public Map<String, Integer> seedDefaults() {
        return service.seedDefaults();
    }

    // ---------- orders ----------

    @GetMapping("/orders")
    @PreAuthorize(VIEW)
    public PageResponse<LabDto.OrderResponse> orders(
            @RequestParam(required = false) Long encounterId,
            @RequestParam(required = false) Long patientId,
            @RequestParam(required = false) LabOrderStatus status,
            @RequestParam(defaultValue = "false") boolean pending,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "15") int size) {
        return service.list(encounterId, patientId, status, pending,
                Math.max(page, 0), Math.min(Math.max(size, 1), 50));
    }

    @GetMapping("/orders/{id}")
    @PreAuthorize(VIEW)
    public LabDto.OrderResponse order(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping("/orders")
    @PreAuthorize("hasRole('DOCTOR')")
    @ResponseStatus(HttpStatus.CREATED)
    public List<LabDto.OrderResponse> createOrders(@Valid @RequestBody LabDto.OrderRequest req) {
        return service.createOrders(req);
    }

    @PostMapping("/orders/{id}/collect")
    @PreAuthorize(COLLECT)
    public LabDto.OrderResponse collect(@PathVariable Long id) {
        return service.collect(id);
    }

    @PostMapping("/orders/{id}/result")
    @PreAuthorize("hasRole('LAB_TECHNICIAN')")
    public LabDto.OrderResponse result(@PathVariable Long id, @Valid @RequestBody LabDto.ResultRequest req) {
        return service.enterResult(id, req);
    }

    @PostMapping("/orders/{id}/cancel")
    @PreAuthorize(CANCEL)
    public LabDto.OrderResponse cancel(@PathVariable Long id, @Valid @RequestBody LabDto.CancelRequest req) {
        return service.cancel(id, req.reason());
    }
}