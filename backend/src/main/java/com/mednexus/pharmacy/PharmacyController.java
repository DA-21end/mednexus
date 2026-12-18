package com.mednexus.pharmacy;

import com.mednexus.common.PageResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/pharmacy")
@RequiredArgsConstructor
public class PharmacyController {

    private static final String VIEW_CATALOG = "hasAnyRole('INSTITUTION_ADMIN','DOCTOR','NURSE','PHARMACIST')";
    private static final String MANAGE_CATALOG = "hasAnyRole('INSTITUTION_ADMIN','PHARMACIST')";
    private static final String VIEW_STOCK = "hasAnyRole('INSTITUTION_ADMIN','PHARMACIST')";
    private static final String STOCK_KEEPER = "hasRole('PHARMACIST')";

    private final PharmacyService service;

    // ---------- medicines ----------

    @GetMapping("/medications")
    @PreAuthorize(VIEW_CATALOG)
    public List<PharmacyDto.MedicationResponse> medications(
            @RequestParam(defaultValue = "false") boolean includeInactive) {
        return service.listMedications(includeInactive);
    }

    @PostMapping("/medications")
    @PreAuthorize(MANAGE_CATALOG)
    @ResponseStatus(HttpStatus.CREATED)
    public PharmacyDto.MedicationResponse createMedication(@Valid @RequestBody PharmacyDto.MedicationRequest req) {
        return service.createMedication(req);
    }

    @PutMapping("/medications/{id}")
    @PreAuthorize(MANAGE_CATALOG)
    public PharmacyDto.MedicationResponse updateMedication(@PathVariable Long id,
                                                           @Valid @RequestBody PharmacyDto.MedicationRequest req) {
        return service.updateMedication(id, req);
    }

    @PatchMapping("/medications/{id}/active")
    @PreAuthorize(MANAGE_CATALOG)
    public PharmacyDto.MedicationResponse setActive(@PathVariable Long id, @RequestParam boolean value) {
        return service.setMedicationActive(id, value);
    }

    // ---------- stock ----------

    @GetMapping("/batches")
    @PreAuthorize(VIEW_STOCK)
    public PageResponse<PharmacyDto.BatchResponse> batches(
            @RequestParam(required = false) Long medicationId,
            @RequestParam(defaultValue = "true") boolean inStock,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "15") int size) {
        return service.listBatches(medicationId, inStock, Math.max(page, 0), Math.min(Math.max(size, 1), 50));
    }

    @PostMapping("/batches")
    @PreAuthorize(STOCK_KEEPER)
    @ResponseStatus(HttpStatus.CREATED)
    public PharmacyDto.BatchResponse receive(@Valid @RequestBody PharmacyDto.BatchRequest req) {
        return service.receive(req);
    }

    @PostMapping("/batches/{id}/write-off")
    @PreAuthorize(STOCK_KEEPER)
    public PharmacyDto.BatchResponse writeOff(@PathVariable Long id, @Valid @RequestBody PharmacyDto.WriteOffRequest req) {
        return service.writeOff(id, req);
    }

    @GetMapping("/alerts")
    @PreAuthorize(VIEW_STOCK)
    public PharmacyDto.Alerts alerts() {
        return service.alerts();
    }
}