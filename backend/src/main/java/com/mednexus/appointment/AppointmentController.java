package com.mednexus.appointment;

import com.mednexus.common.PageResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/v1/appointments")
@RequiredArgsConstructor
public class AppointmentController {

    private static final String VIEW = "hasAnyRole('INSTITUTION_ADMIN','RECEPTIONIST','NURSE','DOCTOR')";
    private static final String MANAGE = "hasAnyRole('INSTITUTION_ADMIN','RECEPTIONIST')";
    private static final String STATUS = "hasAnyRole('INSTITUTION_ADMIN','RECEPTIONIST','DOCTOR')";

    private final AppointmentService service;

    @GetMapping
    @PreAuthorize(VIEW)
    public PageResponse<AppointmentDto.Response> list(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Long doctorId,
            @RequestParam(required = false) AppointmentStatus status,
            @RequestParam(required = false) Long patientId,
            @RequestParam(defaultValue = "asc") String order,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "15") int size) {
        return service.list(from, to, doctorId, status, patientId, "desc".equalsIgnoreCase(order),
                Math.max(page, 0), Math.min(Math.max(size, 1), 50));
    }

    @GetMapping("/doctors")
    @PreAuthorize(VIEW)
    public List<AppointmentDto.DoctorOption> doctors() {
        return service.doctors();
    }

    @GetMapping("/busy")
    @PreAuthorize(VIEW)
    public List<AppointmentDto.Slot> busy(
            @RequestParam Long doctorId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return service.busy(doctorId, date);
    }

    @GetMapping("/{id}")
    @PreAuthorize(VIEW)
    public AppointmentDto.Response get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping
    @PreAuthorize(MANAGE)
    @ResponseStatus(HttpStatus.CREATED)
    public AppointmentDto.Response create(@Valid @RequestBody AppointmentDto.Request req) {
        return service.create(req);
    }

    @PutMapping("/{id}")
    @PreAuthorize(MANAGE)
    public AppointmentDto.Response update(@PathVariable Long id, @Valid @RequestBody AppointmentDto.UpdateRequest req) {
        return service.update(id, req);
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize(STATUS)
    public AppointmentDto.Response changeStatus(@PathVariable Long id,
                                                @Valid @RequestBody AppointmentDto.StatusRequest req) {
        return service.changeStatus(id, req);
    }
}