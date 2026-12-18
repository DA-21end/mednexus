package com.mednexus.patient;

import jakarta.validation.constraints.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;

public final class PatientDto {

    private PatientDto() {}

    public record Request(
            @NotBlank(message = "First name is required") @Size(max = 60) String firstName,
            @NotBlank(message = "Last name is required") @Size(max = 60) String lastName,
            @NotNull(message = "Gender is required") Gender gender,
            @NotNull(message = "Date of birth is required")
            @PastOrPresent(message = "Date of birth cannot be in the future") LocalDate dateOfBirth,
            @NotBlank(message = "Phone number is required")
            @Pattern(regexp = "^[0-9+\\-\\s()]{7,20}$", message = "Enter a valid phone number") String phone,
            @Size(max = 200) String address,
            @Pattern(regexp = "^$|^(A|B|AB|O)[+-]$", message = "Invalid blood type") String bloodType,
            @Size(max = 120) String emergencyContact) {}

    public record Response(
            Long id, String mrn, String firstName, String lastName, String fullName,
            Gender gender, LocalDate dateOfBirth, int age, String phone, String address,
            String bloodType, String emergencyContact, boolean active, LocalDateTime createdAt) {

        public static Response from(Patient p) {
            return new Response(p.getId(), p.getMrn(), p.getFirstName(), p.getLastName(),
                    p.getFirstName() + " " + p.getLastName(), p.getGender(), p.getDateOfBirth(),
                    Period.between(p.getDateOfBirth(), LocalDate.now()).getYears(),
                    p.getPhone(), p.getAddress(), p.getBloodType(), p.getEmergencyContact(),
                    p.isActive(), p.getCreatedAt());
        }
    }
}