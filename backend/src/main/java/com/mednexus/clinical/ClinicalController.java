package com.mednexus.clinical;

import com.mednexus.common.PageResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/encounters")
@RequiredArgsConstructor
public class ClinicalController {

    private static final String VIEW = "hasAnyRole('INSTITUTION_ADMIN','DOCTOR','NURSE')";
    private static final String CLINICIAN = "hasAnyRole('DOCTOR','NURSE')";
    private static final String DOCTOR = "hasRole('DOCTOR')";

    private final ClinicalService service;

    @GetMapping
    @PreAuthorize(VIEW)
    public PageResponse<ClinicalDto.Response> list(
            @RequestParam(required = false) Long patientId,
            @RequestParam(required = false) EncounterStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "15") int size) {
        return service.list(patientId, status, Math.max(page, 0), Math.min(Math.max(size, 1), 50));
    }

    @GetMapping("/{id}")
    @PreAuthorize(VIEW)
    public ClinicalDto.Response get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping
    @PreAuthorize(CLINICIAN)
    public ClinicalDto.Response start(@Valid @RequestBody ClinicalDto.StartRequest req) {
        return service.start(req);
    }

    @PutMapping("/{id}")
    @PreAuthorize(DOCTOR)
    public ClinicalDto.Response update(@PathVariable Long id, @Valid @RequestBody ClinicalDto.UpdateRequest req) {
        return service.update(id, req);
    }

    @PostMapping("/{id}/vitals")
    @PreAuthorize(CLINICIAN)
    public ClinicalDto.Response addVitals(@PathVariable Long id, @Valid @RequestBody ClinicalDto.VitalRequest req) {
        return service.addVitals(id, req);
    }

    @PostMapping("/{id}/complete")
    @PreAuthorize(DOCTOR)
    public ClinicalDto.Response complete(@PathVariable Long id, @Valid @RequestBody ClinicalDto.UpdateRequest req) {
        return service.complete(id, req);
    }
}