package com.mednexus.institution;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public final class InstitutionDto {

    private InstitutionDto() {}

    public record Request(
            @NotBlank(message = "Name is required") @Size(max = 150) String name,
            @Size(max = 30) String type,
            @Size(max = 60) String region,
            @Size(max = 60) String city,
            @Size(max = 20) String phone,
            @Size(max = 50) String licenseNo) {}

    public record Response(
            Long id, String name, String type, String region, String city,
            String phone, String licenseNo, boolean active, LocalDateTime createdAt) {

        public static Response from(Institution i) {
            return new Response(i.getId(), i.getName(), i.getType(), i.getRegion(), i.getCity(),
                    i.getPhone(), i.getLicenseNo(), i.isActive(), i.getCreatedAt());
        }
    }
}