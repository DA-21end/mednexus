package com.mednexus.appointment;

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

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

import static com.mednexus.appointment.AppointmentStatus.*;

@Service
@RequiredArgsConstructor
public class AppointmentService {

    private static final ZoneId CLINIC_ZONE = ZoneId.of("Africa/Addis_Ababa");
    private static final List<AppointmentStatus> ACTIVE = List.of(SCHEDULED, CHECKED_IN);
    private static final Set<Role> FRONT_DESK = EnumSet.of(Role.INSTITUTION_ADMIN, Role.RECEPTIONIST);

    private static final Map<AppointmentStatus, Set<AppointmentStatus>> TRANSITIONS = Map.of(
            SCHEDULED, EnumSet.of(CHECKED_IN, CANCELLED, NO_SHOW),
            CHECKED_IN, EnumSet.of(COMPLETED, CANCELLED));

    private final AppointmentRepository appointmentRepository;
    private final PatientRepository patientRepository;
    private final UserRepository userRepository;

    // ------------------------------------------------------------ queries

    @Transactional(readOnly = true)
    public PageResponse<AppointmentDto.Response> list(LocalDate from, LocalDate to, Long doctorId,
                                                      AppointmentStatus status, Long patientId,
                                                      boolean newestFirst, int page, int size) {
        AuthPrincipal p = CurrentUser.get();
        Long iid = tenantId(p);
        // A doctor only ever sees their own appointments
        Long doctorFilter = p.role() == Role.DOCTOR ? p.userId() : doctorId;

        Specification<Appointment> spec = (root, query, cb) -> {
            List<Predicate> ps = new ArrayList<>();
            ps.add(cb.equal(root.get("institutionId"), iid));
            if (from != null) {
                ps.add(cb.greaterThanOrEqualTo(root.<LocalDateTime>get("scheduledAt"), from.atStartOfDay()));
            }
            if (to != null) {
                ps.add(cb.lessThan(root.<LocalDateTime>get("scheduledAt"), to.plusDays(1).atStartOfDay()));
            }
            if (doctorFilter != null) ps.add(cb.equal(root.get("doctorId"), doctorFilter));
            if (status != null) ps.add(cb.equal(root.get("status"), status));
            if (patientId != null) ps.add(cb.equal(root.get("patientId"), patientId));
            return cb.and(ps.toArray(new Predicate[0]));
        };

        Sort sort = Sort.by(newestFirst ? Sort.Direction.DESC : Sort.Direction.ASC, "scheduledAt");
        Page<Appointment> result = appointmentRepository.findAll(spec, PageRequest.of(page, size, sort));
        return new PageResponse<>(toResponses(result.getContent()), result.getNumber(), result.getSize(),
                result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public AppointmentDto.Response get(Long id) {
        return toResponses(List.of(find(id, CurrentUser.get()))).get(0);
    }

    @Transactional(readOnly = true)
    public List<AppointmentDto.DoctorOption> doctors() {
        Long iid = tenantId(CurrentUser.get());
        return userRepository.findByInstitutionIdAndRoleAndActiveTrueOrderByFullNameAsc(iid, Role.DOCTOR).stream()
                .map(d -> new AppointmentDto.DoctorOption(d.getId(), d.getFullName())).toList();
    }

    /** Booked time ranges of one doctor on one day (used by the booking form). */
    @Transactional(readOnly = true)
    public List<AppointmentDto.Slot> busy(Long doctorId, LocalDate date) {
        Long iid = tenantId(CurrentUser.get());
        requireDoctor(doctorId, iid);
        return appointmentRepository
                .findBusy(iid, doctorId, ACTIVE, date.atStartOfDay(), date.plusDays(1).atStartOfDay()).stream()
                .map(a -> new AppointmentDto.Slot(a.getId(), a.getScheduledAt(), a.getEndAt())).toList();
    }

    // ------------------------------------------------------------ commands

    @Transactional
    public AppointmentDto.Response create(AppointmentDto.Request req) {
        AuthPrincipal p = CurrentUser.get();
        Long iid = tenantId(p);

        Patient patient = patientRepository.findByIdAndInstitutionId(req.patientId(), iid)
                .orElseThrow(() -> new ResourceNotFoundException("Patient", req.patientId()));
        if (!patient.isActive()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This patient is inactive");
        }
        AppUser doctor = requireDoctor(req.doctorId(), iid);

        LocalDateTime start = normalize(req.scheduledAt());
        validateTime(start, req.durationMinutes(), true);
        LocalDateTime end = start.plusMinutes(req.durationMinutes());
        assertNoOverlap(iid, doctor.getId(), patient.getId(), start, end, null);

        Appointment a = new Appointment();
        a.setInstitutionId(iid);
        a.setPatientId(patient.getId());
        a.setDoctorId(doctor.getId());
        a.setScheduledAt(start);
        a.setEndAt(end);
        a.setDurationMinutes(req.durationMinutes());
        a.setStatus(SCHEDULED);
        a.setReason(blankToNull(req.reason()));
        a.setCreatedBy(p.userId());
        return toResponses(List.of(saveChecked(a))).get(0);
    }

    @Transactional
    public AppointmentDto.Response update(Long id, AppointmentDto.UpdateRequest req) {
        AuthPrincipal p = CurrentUser.get();
        Long iid = tenantId(p);
        Appointment a = find(id, p);
        if (a.getStatus() != SCHEDULED) {
            throw new ApiException(HttpStatus.CONFLICT, "Only scheduled appointments can be edited");
        }
        AppUser doctor = requireDoctor(req.doctorId(), iid);

        LocalDateTime start = normalize(req.scheduledAt());
        validateTime(start, req.durationMinutes(), !start.equals(a.getScheduledAt()));
        LocalDateTime end = start.plusMinutes(req.durationMinutes());
        assertNoOverlap(iid, doctor.getId(), a.getPatientId(), start, end, a.getId());

        a.setDoctorId(doctor.getId());
        a.setScheduledAt(start);
        a.setEndAt(end);
        a.setDurationMinutes(req.durationMinutes());
        a.setReason(blankToNull(req.reason()));
        return toResponses(List.of(saveChecked(a))).get(0);
    }

    @Transactional
    public AppointmentDto.Response changeStatus(Long id, AppointmentDto.StatusRequest req) {
        AuthPrincipal p = CurrentUser.get();
        Appointment a = find(id, p);
        AppointmentStatus target = req.status();

        if (!TRANSITIONS.getOrDefault(a.getStatus(), Set.of()).contains(target)) {
            throw new ApiException(HttpStatus.CONFLICT,
                    "Cannot change status from " + a.getStatus() + " to " + target);
        }

        LocalDateTime now = LocalDateTime.now(CLINIC_ZONE);
        switch (target) {
            case CHECKED_IN -> {
                requireFrontDesk(p);
                if (!a.getScheduledAt().toLocalDate().equals(now.toLocalDate())) {
                    throw new ApiException(HttpStatus.BAD_REQUEST,
                            "Check-in is only possible on the day of the appointment");
                }
            }
            case NO_SHOW -> {
                requireFrontDesk(p);
                if (a.getScheduledAt().isAfter(now)) {
                    throw new ApiException(HttpStatus.BAD_REQUEST,
                            "An appointment can be marked no-show only after its time has passed");
                }
            }
            case CANCELLED -> {
                requireFrontDesk(p);
                a.setCancelReason(blankToNull(req.cancelReason()));
            }
            case COMPLETED -> {
                boolean ownDoctor = p.role() == Role.DOCTOR && a.getDoctorId().equals(p.userId());
                if (!ownDoctor && p.role() != Role.INSTITUTION_ADMIN) {
                    throw new ApiException(HttpStatus.FORBIDDEN,
                            "Only the assigned doctor or an administrator can complete an appointment");
                }
            }
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid status");
        }

        a.setStatus(target);
        return toResponses(List.of(appointmentRepository.save(a))).get(0);
    }

    // ------------------------------------------------------------ helpers

    private Appointment find(Long id, AuthPrincipal p) {
        Appointment a = appointmentRepository.findByIdAndInstitutionId(id, tenantId(p))
                .orElseThrow(() -> new ResourceNotFoundException("Appointment", id));
        if (p.role() == Role.DOCTOR && !a.getDoctorId().equals(p.userId())) {
            throw new ResourceNotFoundException("Appointment", id);
        }
        return a;
    }

    private Long tenantId(AuthPrincipal p) {
        if (p.institutionId() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This action requires an institution account");
        }
        return p.institutionId();
    }

    private void requireFrontDesk(AuthPrincipal p) {
        if (!FRONT_DESK.contains(p.role())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You are not allowed to perform this action");
        }
    }

    private AppUser requireDoctor(Long doctorId, Long iid) {
        return userRepository.findById(doctorId)
                .filter(u -> Objects.equals(u.getInstitutionId(), iid) && u.getRole() == Role.DOCTOR && u.isActive())
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "The selected doctor is not available"));
    }

    private LocalDateTime normalize(LocalDateTime t) {
        return t.withSecond(0).withNano(0);
    }

    private void validateTime(LocalDateTime start, int durationMinutes, boolean checkPast) {
        if (durationMinutes % 5 != 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Duration must be a multiple of 5 minutes");
        }
        if (checkPast && start.isBefore(LocalDateTime.now(CLINIC_ZONE).minusMinutes(5))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "The appointment time cannot be in the past");
        }
    }

    private void assertNoOverlap(Long iid, Long doctorId, Long patientId,
                                 LocalDateTime start, LocalDateTime end, Long excludeId) {
        long exclude = excludeId == null ? -1L : excludeId;
        if (appointmentRepository.existsOverlapForDoctor(iid, doctorId, ACTIVE, start, end, exclude)) {
            throw new ApiException(HttpStatus.CONFLICT, "The doctor already has an appointment at this time");
        }
        if (appointmentRepository.existsOverlapForPatient(iid, patientId, ACTIVE, start, end, exclude)) {
            throw new ApiException(HttpStatus.CONFLICT, "The patient already has another appointment at this time");
        }
    }

    /** Saves and flushes so the database constraint is checked now (covers two simultaneous bookings). */
    private Appointment saveChecked(Appointment a) {
        try {
            return appointmentRepository.saveAndFlush(a);
        } catch (DataIntegrityViolationException ex) {
            throw new ApiException(HttpStatus.CONFLICT, "This time slot was just taken for the selected doctor");
        }
    }

    private List<AppointmentDto.Response> toResponses(List<Appointment> list) {
        Set<Long> patientIds = list.stream().map(Appointment::getPatientId).collect(Collectors.toSet());
        Set<Long> doctorIds = list.stream().map(Appointment::getDoctorId).collect(Collectors.toSet());
        Map<Long, Patient> patients = patientRepository.findAllById(patientIds).stream()
                .collect(Collectors.toMap(Patient::getId, Function.identity()));
        Map<Long, AppUser> doctors = userRepository.findAllById(doctorIds).stream()
                .collect(Collectors.toMap(AppUser::getId, Function.identity()));
        return list.stream()
                .map(a -> AppointmentDto.Response.from(a, patients.get(a.getPatientId()), doctors.get(a.getDoctorId())))
                .toList();
    }

    private String blankToNull(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }
}