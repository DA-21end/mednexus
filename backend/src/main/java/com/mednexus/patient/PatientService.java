package com.mednexus.patient;

import com.mednexus.common.ApiException;
import com.mednexus.common.PageResponse;
import com.mednexus.common.ResourceNotFoundException;
import com.mednexus.security.CurrentUser;
import com.mednexus.user.Role;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class PatientService {

    private final PatientRepository repository;

    @Transactional(readOnly = true)
    public PageResponse<PatientDto.Response> search(String q, boolean includeInactive, Pageable pageable) {
        Long institutionId = tenantId();
        String pattern = (q == null || q.isBlank()) ? "%" : "%" + q.trim().toLowerCase() + "%";
        // Only the Institution Admin may see deactivated patients
        boolean inactiveAllowed = includeInactive && CurrentUser.get().role() == Role.INSTITUTION_ADMIN;
        return PageResponse.of(repository.search(institutionId, pattern, inactiveAllowed, pageable)
                .map(PatientDto.Response::from));
    }

    @Transactional(readOnly = true)
    public PatientDto.Response get(Long id) {
        return PatientDto.Response.from(find(id));
    }

    @Transactional
    public PatientDto.Response create(PatientDto.Request req) {
        Long institutionId = tenantId();
        String first = req.firstName().trim();
        String last = req.lastName().trim();
        String phone = req.phone().trim();

        if (repository.existsByInstitutionIdAndPhoneAndDateOfBirthAndFirstNameIgnoreCaseAndLastNameIgnoreCase(
                institutionId, phone, req.dateOfBirth(), first, last)) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "A patient with the same name, birth date and phone already exists");
        }

        Patient p = new Patient();
        p.setInstitutionId(institutionId);
        p.setMrn(String.format("MRN-%06d", repository.nextMrnNumber(institutionId)));
        apply(p, req, first, last, phone);
        return PatientDto.Response.from(repository.save(p));
    }

    @Transactional
    public PatientDto.Response update(Long id, PatientDto.Request req) {
        Patient p = find(id);
        String first = req.firstName().trim();
        String last = req.lastName().trim();
        String phone = req.phone().trim();

        if (repository.existsByInstitutionIdAndPhoneAndDateOfBirthAndFirstNameIgnoreCaseAndLastNameIgnoreCaseAndIdNot(
                p.getInstitutionId(), phone, req.dateOfBirth(), first, last, id)) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "Another patient with the same name, birth date and phone already exists");
        }
        apply(p, req, first, last, phone);
        return PatientDto.Response.from(repository.save(p));
    }

    @Transactional
    public PatientDto.Response setActive(Long id, boolean active) {
        Patient p = find(id);
        p.setActive(active);
        return PatientDto.Response.from(repository.save(p));
    }

    // ---------- helpers ----------

    /** Loads a patient only if it belongs to the caller's institution (others look like "not found"). */
    private Patient find(Long id) {
        return repository.findByIdAndInstitutionId(id, tenantId())
                .orElseThrow(() -> new ResourceNotFoundException("Patient", id));
    }

    private Long tenantId() {
        Long id = CurrentUser.institutionId();
        if (id == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This action requires an institution account");
        }
        return id;
    }

    private void apply(Patient p, PatientDto.Request r, String first, String last, String phone) {
        p.setFirstName(first);
        p.setLastName(last);
        p.setGender(r.gender());
        p.setDateOfBirth(r.dateOfBirth());
        p.setPhone(phone);
        p.setAddress(blankToNull(r.address()));
        p.setBloodType(blankToNull(r.bloodType()));
        p.setEmergencyContact(blankToNull(r.emergencyContact()));
    }

    private String blankToNull(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }
}