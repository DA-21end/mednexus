package com.mednexus.user;

import jakarta.validation.constraints.*;

import java.time.LocalDateTime;

public final class UserDto {

    private UserDto() {}

    public record CreateRequest(
            @NotBlank @Pattern(regexp = "^[A-Za-z0-9._-]{3,50}$",
                    message = "Username: 3-50 letters, digits, dot, dash or underscore") String username,
            @Email @Size(max = 120) String email,
            @NotBlank @Size(min = 8, max = 72, message = "Password must be 8-72 characters") String password,
            @NotBlank @Size(max = 120) String fullName,
            @NotNull(message = "Role is required") Role role,
            Long institutionId) {}

    public record UpdateRequest(
            @Email @Size(max = 120) String email,
            @NotBlank @Size(max = 120) String fullName,
            @NotNull Role role) {}

    public record PasswordRequest(
            @NotBlank @Size(min = 8, max = 72, message = "Password must be 8-72 characters") String newPassword) {}

    public record Response(Long id, Long institutionId, String institutionName, String username,
                           String email, String fullName, Role role, boolean active,
                           LocalDateTime createdAt) {

        public static Response from(AppUser u, String institutionName) {
            return new Response(u.getId(), u.getInstitutionId(), institutionName, u.getUsername(),
                    u.getEmail(), u.getFullName(), u.getRole(), u.isActive(), u.getCreatedAt());
        }
    }
}