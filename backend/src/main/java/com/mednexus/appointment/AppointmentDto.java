package com.mednexus.appointment;

import com.mednexus.patient.Patient;
import com.mednexus.user.AppUser;
import jakarta.validation.constraints.*;

import java.time.LocalDateTime;

public final class AppointmentDto {

    private AppointmentDto() {}

    public record Request(
            @NotNull(message = "Patient is required") Long patientId,
            @NotNull(message = "Doctor is required") Long doctorId,
            @NotNull(message = "Date and time are required") LocalDateTime scheduledAt,
            @NotNull(message = "Duration is required")
            @Min(value = 10, message = "Minimum duration is 10 minutes")
            @Max(value = 240, message = "Maximum duration is 240 minutes") Integer durationMinutes,
            @Size(max = 200) String reason) {}

    public record UpdateRequest(
            @NotNull(message = "Doctor is required") Long doctorId,
            @NotNull(message = "Date and time are required") LocalDateTime scheduledAt,
            @NotNull(message = "Duration is required")
            @Min(value = 10, message = "Minimum duration is 10 minutes")
            @Max(value = 240, message = "Maximum duration is 240 minutes") Integer durationMinutes,
            @Size(max = 200) String reason) {}

    public record StatusRequest(
            @NotNull(message = "Status is required") AppointmentStatus status,
            @Size(max = 200) String cancelReason) {}

    public record Slot(Long id, LocalDateTime start, LocalDateTime end) {}

    public record DoctorOption(Long id, String fullName) {}

    public record Response(
            Long id, Long patientId, String patientName, String patientMrn,
            Long doctorId, String doctorName,
            LocalDateTime scheduledAt, LocalDateTime endAt, int durationMinutes,
            AppointmentStatus status, String reason, String cancelReason, LocalDateTime createdAt) {

        public static Response from(Appointment a, Patient p, AppUser d) {
            return new Response(a.getId(), a.getPatientId(),
                    p == null ? null : p.getFirstName() + " " + p.getLastName(),
                    p == null ? null : p.getMrn(),
                    a.getDoctorId(), d == null ? null : d.getFullName(),
                    a.getScheduledAt(), a.getEndAt(), a.getDurationMinutes(),
                    a.getStatus(), a.getReason(), a.getCancelReason(), a.getCreatedAt());
        }
    }
}