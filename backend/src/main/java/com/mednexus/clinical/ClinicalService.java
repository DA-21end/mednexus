package com.mednexus.clinical;

import com.mednexus.appointment.Appointment;
import com.mednexus.appointment.AppointmentRepository;
import com.mednexus.appointment.AppointmentStatus;
import com.mednexus.common.ApiException;
import com.mednexus.common.PageResponse;
import com.mednexus.common.ResourceNotFoundException;
import com.mednexus.patient.Patient;
import com.mednexus.patient.PatientRepository;
import com.mednexus.security.AuthPrincipal;
import com.mednexus.security.CurrentUser;
import com.mednexus.user.AppUser;
import com.mednexus.user.Role;
import com.mednexus.user.UserRepository;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ClinicalService {

    private static final ZoneId CLINIC_ZONE = ZoneId.of("Africa/Addis_Ababa");

    private final EncounterRepository encounterRepository;
    private final VitalSignRepository vitalSignRepository;
    private final AppointmentRepository appointmentRepository;
    private final PatientRepository patientRepository;
    private final UserRepository userRepository;

    // ------------------------------------------------------------ queries

    @Transactional(readOnly = true)
    public PageResponse<ClinicalDto.Response> list(Long patientId, EncounterStatus status, int page, int size) {
        AuthPrincipal p = CurrentUser.get();
        Long iid = tenantId(p);
        // Without a patient filter a doctor sees only their own consultations
        Long doctorFilter = (p.role() == Role.DOCTOR && patientId == null) ? p.userId() : null;

        Specification<Encounter> spec = (root, query, cb) -> {
            List<Predicate> ps = new ArrayList<>();
            ps.add(cb.equal(root.get("institutionId"), iid));
            if (patientId != null) ps.add(cb.equal(root.get("patientId"), patientId));
            if (status != null) ps.add(cb.equal(root.get("status"), status));
            if (doctorFilter != null) ps.add(cb.equal(root.get("doctorId"), doctorFilter));
            return cb.and(ps.toArray(new Predicate[0]));
        };

        Sort sort = Sort.by(Sort.Direction.DESC, "visitDate").and(Sort.by(Sort.Direction.DESC, "id"));
        Page<Encounter> result = encounterRepository.findAll(spec, PageRequest.of(page, size, sort));
        return new PageResponse<>(toResponses(result.getContent(), false), result.getNumber(),
                result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public ClinicalDto.Response get(Long id) {
        AuthPrincipal p = CurrentUser.get();
        return toResponses(List.of(find(id, tenantId(p))), true).get(0);
    }

    // ------------------------------------------------------------ commands

    @Transactional
    public ClinicalDto.Response start(ClinicalDto.StartRequest req) {
        AuthPrincipal p = CurrentUser.get();
        Long iid = tenantId(p);

        Patient patient = patientRepository.findByIdAndInstitutionId(req.patientId(), iid)
                .orElseThrow(() -> new ResourceNotFoundException("Patient", req.patientId()));
        if (!patient.isActive()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This patient is inactive");
        }

        Long doctorId;
        Long appointmentId = null;

        if (req.appointmentId() != null) {
            Appointment a = appointmentRepository.findByIdAndInstitutionId(req.appointmentId(), iid)
                    .orElseThrow(() -> new ResourceNotFoundException("Appointment", req.appointmentId()));
            if (!a.getPatientId().equals(patient.getId())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "The appointment does not belong to this patient");
            }
            // Starting twice returns the existing consultation
            Optional<Encounter> existing = encounterRepository.findByAppointmentIdAndInstitutionId(a.getId(), iid);
            if (existing.isPresent()) {
                return toResponses(List.of(existing.get()), true).get(0);
            }
            if (a.getStatus() != AppointmentStatus.CHECKED_IN) {
                throw new ApiException(HttpStatus.CONFLICT,
                        "The patient must be checked in before the consultation can start");
            }
            if (p.role() == Role.DOCTOR && !a.getDoctorId().equals(p.userId())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "This appointment belongs to another doctor");
            }
            doctorId = a.getDoctorId();
            appointmentId = a.getId();
        } else {
            if (p.role() != Role.DOCTOR) {
                throw new ApiException(HttpStatus.FORBIDDEN,
                        "Only a doctor can start a consultation without an appointment");
            }
            Optional<Encounter> open = encounterRepository
                    .findFirstByInstitutionIdAndPatientIdAndDoctorIdAndStatusAndAppointmentIdIsNull(
                            iid, patient.getId(), p.userId(), EncounterStatus.OPEN);
            if (open.isPresent()) {
                return toResponses(List.of(open.get()), true).get(0);
            }
            doctorId = p.userId();
        }

        Encounter e = new Encounter();
        e.setInstitutionId(iid);
        e.setPatientId(patient.getId());
        e.setDoctorId(doctorId);
        e.setAppointmentId(appointmentId);
        e.setStatus(EncounterStatus.OPEN);
        e.setVisitDate(LocalDateTime.now(CLINIC_ZONE).withNano(0));
        e.setCreatedBy(p.userId());
        try {
            e = encounterRepository.saveAndFlush(e);
        } catch (DataIntegrityViolationException ex) {
            throw new ApiException(HttpStatus.CONFLICT, "A consultation already exists for this appointment");
        }
        return toResponses(List.of(e), true).get(0);
    }

    @Transactional
    public ClinicalDto.Response update(Long id, ClinicalDto.UpdateRequest req) {
        AuthPrincipal p = CurrentUser.get();
        Encounter e = find(id, tenantId(p));
        requireOpen(e);
        requireAssignedDoctor(e, p);
        applyNotes(e, req);
        return toResponses(List.of(encounterRepository.save(e)), true).get(0);
    }

    @Transactional
    public ClinicalDto.Response addVitals(Long id, ClinicalDto.VitalRequest req) {
        AuthPrincipal p = CurrentUser.get();
        Long iid = tenantId(p);
        Encounter e = find(id, iid);
        requireOpen(e);
        if (p.role() == Role.DOCTOR && !e.getDoctorId().equals(p.userId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This consultation belongs to another doctor");
        }
        if (req.temperature() == null && req.pulse() == null && req.bpSystolic() == null
                && req.bpDiastolic() == null && req.respiratoryRate() == null
                && req.oxygenSaturation() == null && req.weightKg() == null && req.heightCm() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Enter at least one measurement");
        }
        if ((req.bpSystolic() == null) != (req.bpDiastolic() == null)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Enter both systolic and diastolic blood pressure");
        }
        if (req.bpSystolic() != null && req.bpSystolic() <= req.bpDiastolic()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Systolic pressure must be higher than diastolic");
        }

        VitalSign v = new VitalSign();
        v.setInstitutionId(iid);
        v.setEncounterId(e.getId());
        v.setTemperature(req.temperature());
        v.setPulse(req.pulse());
        v.setBpSystolic(req.bpSystolic());
        v.setBpDiastolic(req.bpDiastolic());
        v.setRespiratoryRate(req.respiratoryRate());
        v.setOxygenSaturation(req.oxygenSaturation());
        v.setWeightKg(req.weightKg());
        v.setHeightCm(req.heightCm());
        v.setRecordedBy(p.userId());
        vitalSignRepository.save(v);
        return toResponses(List.of(e), true).get(0);
    }

    /** Saves the notes, locks the consultation and completes the linked appointment. */
    @Transactional
    public ClinicalDto.Response complete(Long id, ClinicalDto.UpdateRequest req) {
        AuthPrincipal p = CurrentUser.get();
        Long iid = tenantId(p);
        Encounter e = find(id, iid);
        requireOpen(e);
        requireAssignedDoctor(e, p);
        applyNotes(e, req);

        if (e.getChiefComplaint() == null || e.getDiagnosis() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "Chief complaint and diagnosis are required to complete the consultation");
        }
        e.setStatus(EncounterStatus.COMPLETED);
        e.setCompletedAt(LocalDateTime.now(CLINIC_ZONE).withNano(0));
        encounterRepository.save(e);

        if (e.getAppointmentId() != null) {
            appointmentRepository.findByIdAndInstitutionId(e.getAppointmentId(), iid).ifPresent(a -> {
                if (a.getStatus() == AppointmentStatus.CHECKED_IN) {
                    a.setStatus(AppointmentStatus.COMPLETED);
                    appointmentRepository.save(a);
                }
            });
        }
        return toResponses(List.of(e), true).get(0);
    }

    // ------------------------------------------------------------ helpers

    private Encounter find(Long id, Long iid) {
        return encounterRepository.findByIdAndInstitutionId(id, iid)
                .orElseThrow(() -> new ResourceNotFoundException("Encounter", id));
    }

    private Long tenantId(AuthPrincipal p) {
        if (p.institutionId() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This action requires an institution account");
        }
        return p.institutionId();
    }

    private void requireOpen(Encounter e) {
        if (e.getStatus() != EncounterStatus.OPEN) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "This consultation is completed and can no longer be changed");
        }
    }

    private void requireAssignedDoctor(Encounter e, AuthPrincipal p) {
        if (p.role() != Role.DOCTOR || !e.getDoctorId().equals(p.userId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the assigned doctor can edit the clinical notes");
        }
    }

    private void applyNotes(Encounter e, ClinicalDto.UpdateRequest r) {
        e.setChiefComplaint(blankToNull(r.chiefComplaint()));
        e.setDiagnosis(blankToNull(r.diagnosis()));
        e.setNotes(blankToNull(r.notes()));
    }

    private List<ClinicalDto.Response> toResponses(List<Encounter> list, boolean withVitals) {
        if (list.isEmpty()) return List.of();

        Map<Long, List<VitalSign>> vitals = withVitals
                ? vitalSignRepository.findByEncounterIdInOrderByCreatedAtDesc(
                        list.stream().map(Encounter::getId).toList())
                    .stream().collect(Collectors.groupingBy(VitalSign::getEncounterId))
                : Map.of();

        Set<Long> userIds = new HashSet<>();
        list.forEach(e -> userIds.add(e.getDoctorId()));
        vitals.values().forEach(vs -> vs.forEach(v -> {
            if (v.getRecordedBy() != null) userIds.add(v.getRecordedBy());
        }));

        Map<Long, AppUser> users = userRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(AppUser::getId, Function.identity()));
        Map<Long, Patient> patients = patientRepository
                .findAllById(list.stream().map(Encounter::getPatientId).collect(Collectors.toSet())).stream()
                .collect(Collectors.toMap(Patient::getId, Function.identity()));

        return list.stream().map(e -> ClinicalDto.Response.from(
                e, patients.get(e.getPatientId()), users.get(e.getDoctorId()),
                vitals.getOrDefault(e.getId(), List.of()).stream()
                        .map(v -> ClinicalDto.VitalResponse.from(v, users.get(v.getRecordedBy())))
                        .toList())).toList();
    }

    private String blankToNull(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }
}