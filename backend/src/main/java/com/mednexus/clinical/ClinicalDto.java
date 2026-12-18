package com.mednexus.clinical;

import com.mednexus.patient.Gender;
import com.mednexus.patient.Patient;
import com.mednexus.user.AppUser;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;
import java.util.List;

public final class ClinicalDto {

    private ClinicalDto() {}

    public record StartRequest(
            @NotNull(message = "Patient is required") Long patientId,
            Long appointmentId) {}

    public record UpdateRequest(
            @Size(max = 500) String chiefComplaint,
            @Size(max = 500) String diagnosis,
            @Size(max = 4000) String notes) {}

    public record VitalRequest(
            @DecimalMin(value = "30.0", message = "Temperature must be 30-45 C")
            @DecimalMax(value = "45.0", message = "Temperature must be 30-45 C")
            @Digits(integer = 2, fraction = 1, message = "Temperature allows one decimal place") BigDecimal temperature,
            @Min(value = 20, message = "Pulse must be 20-250") @Max(value = 250, message = "Pulse must be 20-250") Integer pulse,
            @Min(value = 50, message = "Systolic must be 50-300") @Max(value = 300, message = "Systolic must be 50-300") Integer bpSystolic,
            @Min(value = 30, message = "Diastolic must be 30-200") @Max(value = 200, message = "Diastolic must be 30-200") Integer bpDiastolic,
            @Min(value = 5, message = "Respiratory rate must be 5-80") @Max(value = 80, message = "Respiratory rate must be 5-80") Integer respiratoryRate,
            @Min(value = 50, message = "SpO2 must be 50-100") @Max(value = 100, message = "SpO2 must be 50-100") Integer oxygenSaturation,
            @DecimalMin(value = "0.5", message = "Weight must be 0.5-400 kg")
            @DecimalMax(value = "400.0", message = "Weight must be 0.5-400 kg")
            @Digits(integer = 3, fraction = 2) BigDecimal weightKg,
            @DecimalMin(value = "20.0", message = "Height must be 20-250 cm")
            @DecimalMax(value = "250.0", message = "Height must be 20-250 cm")
            @Digits(integer = 3, fraction = 1) BigDecimal heightCm) {}

    public record VitalResponse(
            Long id, BigDecimal temperature, Integer pulse, Integer bpSystolic, Integer bpDiastolic,
            Integer respiratoryRate, Integer oxygenSaturation, BigDecimal weightKg, BigDecimal heightCm,
            BigDecimal bmi, Long recordedById, String recordedByName, LocalDateTime recordedAt) {

        public static VitalResponse from(VitalSign v, AppUser recorder) {
            BigDecimal bmi = null;
            if (v.getWeightKg() != null && v.getHeightCm() != null) {
                BigDecimal m = v.getHeightCm().divide(BigDecimal.valueOf(100), 4, RoundingMode.HALF_UP);
                bmi = v.getWeightKg().divide(m.multiply(m), 1, RoundingMode.HALF_UP);
            }
            return new VitalResponse(v.getId(), v.getTemperature(), v.getPulse(), v.getBpSystolic(),
                    v.getBpDiastolic(), v.getRespiratoryRate(), v.getOxygenSaturation(), v.getWeightKg(),
                    v.getHeightCm(), bmi, v.getRecordedBy(),
                    recorder == null ? null : recorder.getFullName(), v.getCreatedAt());
        }
    }

    public record Response(
            Long id, Long patientId, String patientName, String patientMrn, Integer patientAge,
            Gender patientGender, String patientBloodType, Long doctorId, String doctorName,
            Long appointmentId, EncounterStatus status, LocalDateTime visitDate,
            String chiefComplaint, String diagnosis, String notes, LocalDateTime completedAt,
            List<VitalResponse> vitals) {

        public static Response from(Encounter e, Patient p, AppUser doctor, List<VitalResponse> vitals) {
            return new Response(e.getId(), e.getPatientId(),
                    p == null ? null : p.getFirstName() + " " + p.getLastName(),
                    p == null ? null : p.getMrn(),
                    p == null ? null : Period.between(p.getDateOfBirth(), LocalDate.now()).getYears(),
                    p == null ? null : p.getGender(),
                    p == null ? null : p.getBloodType(),
                    e.getDoctorId(), doctor == null ? null : doctor.getFullName(),
                    e.getAppointmentId(), e.getStatus(), e.getVisitDate(),
                    e.getChiefComplaint(), e.getDiagnosis(), e.getNotes(), e.getCompletedAt(), vitals);
        }
    }
}