package com.mednexus.institution;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/institutions")
@PreAuthorize("hasRole('SUPER_ADMIN')")
@RequiredArgsConstructor
public class InstitutionController {

    private final InstitutionService service;

    @GetMapping
    public List<InstitutionDto.Response> list() {
        return service.list();
    }

    @GetMapping("/{id}")
    public InstitutionDto.Response get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public InstitutionDto.Response create(@Valid @RequestBody InstitutionDto.Request req) {
        return service.create(req);
    }

    @PutMapping("/{id}")
    public InstitutionDto.Response update(@PathVariable Long id, @Valid @RequestBody InstitutionDto.Request req) {
        return service.update(id, req);
    }

    @PatchMapping("/{id}/active")
    public InstitutionDto.Response setActive(@PathVariable Long id, @RequestParam boolean value) {
        return service.setActive(id, value);
    }
}