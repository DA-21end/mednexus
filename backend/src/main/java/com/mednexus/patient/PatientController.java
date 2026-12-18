package com.mednexus.patient;

import com.mednexus.common.PageResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/patients")
@RequiredArgsConstructor
public class PatientController {

    private static final String VIEW =
            "hasAnyRole('INSTITUTION_ADMIN','DOCTOR','NURSE','RECEPTIONIST','LAB_TECHNICIAN','PHARMACIST','CASHIER')";
    private static final String CREATE = "hasAnyRole('INSTITUTION_ADMIN','RECEPTIONIST')";
    private static final String EDIT = "hasAnyRole('INSTITUTION_ADMIN','RECEPTIONIST','NURSE')";
    private static final String ADMIN = "hasRole('INSTITUTION_ADMIN')";

    private final PatientService service;

    @GetMapping
    @PreAuthorize(VIEW)
    public PageResponse<PatientDto.Response> search(
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "false") boolean includeInactive,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        var pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50),
                Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id")));
        return service.search(search, includeInactive, pageable);
    }

    @GetMapping("/{id}")
    @PreAuthorize(VIEW)
    public PatientDto.Response get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping
    @PreAuthorize(CREATE)
    @ResponseStatus(HttpStatus.CREATED)
    public PatientDto.Response create(@Valid @RequestBody PatientDto.Request req) {
        return service.create(req);
    }

    @PutMapping("/{id}")
    @PreAuthorize(EDIT)
    public PatientDto.Response update(@PathVariable Long id, @Valid @RequestBody PatientDto.Request req) {
        return service.update(id, req);
    }

    @PatchMapping("/{id}/active")
    @PreAuthorize(ADMIN)
    public PatientDto.Response setActive(@PathVariable Long id, @RequestParam boolean value) {
        return service.setActive(id, value);
    }
}