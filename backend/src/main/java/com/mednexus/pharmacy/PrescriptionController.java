package com.mednexus.pharmacy;

import com.mednexus.common.PageResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/prescriptions")
@RequiredArgsConstructor
public class PrescriptionController {

    private static final String VIEW = "hasAnyRole('INSTITUTION_ADMIN','DOCTOR','NURSE','PHARMACIST')";

    private final PrescriptionService service;

    @GetMapping
    @PreAuthorize(VIEW)
    public PageResponse<PrescriptionDto.Response> list(
            @RequestParam(required = false) Long encounterId,
            @RequestParam(required = false) Long patientId,
            @RequestParam(required = false) PrescriptionStatus status,
            @RequestParam(defaultValue = "false") boolean pending,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "15") int size) {
        return service.list(encounterId, patientId, status, pending,
                Math.max(page, 0), Math.min(Math.max(size, 1), 50));
    }

    @GetMapping("/{id}")
    @PreAuthorize(VIEW)
    public PrescriptionDto.Response get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping
    @PreAuthorize("hasRole('DOCTOR')")
    @ResponseStatus(HttpStatus.CREATED)
    public PrescriptionDto.Response create(@Valid @RequestBody PrescriptionDto.CreateRequest req) {
        return service.create(req);
    }

    @PostMapping("/{id}/dispense")
    @PreAuthorize("hasRole('PHARMACIST')")
    public PrescriptionDto.Response dispense(@PathVariable Long id, @Valid @RequestBody PrescriptionDto.DispenseRequest req) {
        return service.dispense(id, req);
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasAnyRole('DOCTOR','PHARMACIST')")
    public PrescriptionDto.Response cancel(@PathVariable Long id, @Valid @RequestBody PrescriptionDto.CancelRequest req) {
        return service.cancel(id, req.reason());
    }
}