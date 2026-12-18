package com.mednexus.institution;

import com.mednexus.common.ApiException;
import com.mednexus.common.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class InstitutionService {

    private final InstitutionRepository repository;

    @Transactional(readOnly = true)
    public List<InstitutionDto.Response> list() {
        return repository.findAll(Sort.by("name")).stream().map(InstitutionDto.Response::from).toList();
    }

    @Transactional(readOnly = true)
    public InstitutionDto.Response get(Long id) {
        return InstitutionDto.Response.from(find(id));
    }

    @Transactional
    public InstitutionDto.Response create(InstitutionDto.Request req) {
        String license = blankToNull(req.licenseNo());
        if (license != null && repository.existsByLicenseNo(license)) {
            throw new ApiException(HttpStatus.CONFLICT, "License number already registered");
        }
        Institution i = new Institution();
        apply(i, req, license);
        return InstitutionDto.Response.from(repository.save(i));
    }

    @Transactional
    public InstitutionDto.Response update(Long id, InstitutionDto.Request req) {
        Institution i = find(id);
        String license = blankToNull(req.licenseNo());
        if (license != null && repository.existsByLicenseNoAndIdNot(license, id)) {
            throw new ApiException(HttpStatus.CONFLICT, "License number already registered");
        }
        apply(i, req, license);
        return InstitutionDto.Response.from(repository.save(i));
    }

    @Transactional
    public InstitutionDto.Response setActive(Long id, boolean active) {
        Institution i = find(id);
        i.setActive(active);
        return InstitutionDto.Response.from(repository.save(i));
    }

    private Institution find(Long id) {
        return repository.findById(id).orElseThrow(() -> new ResourceNotFoundException("Institution", id));
    }

    private void apply(Institution i, InstitutionDto.Request r, String license) {
        i.setName(r.name().trim());
        i.setType(blankToNull(r.type()));
        i.setRegion(blankToNull(r.region()));
        i.setCity(blankToNull(r.city()));
        i.setPhone(blankToNull(r.phone()));
        i.setLicenseNo(license);
    }

    private String blankToNull(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }
}