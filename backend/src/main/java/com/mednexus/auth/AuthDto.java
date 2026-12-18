package com.mednexus.auth;

import com.mednexus.user.Role;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class AuthDto {

    private AuthDto() {}

    public record LoginRequest(
            @NotBlank(message = "Username is required") String username,
            @NotBlank(message = "Password is required") String password) {}

    public record ChangePasswordRequest(
            @NotBlank String currentPassword,
            @NotBlank @Size(min = 8, max = 72, message = "Password must be 8-72 characters") String newPassword) {}

    public record UserInfo(Long id, String username, String fullName, Role role,
                           Long institutionId, String institutionName) {}

    public record LoginResponse(String token, UserInfo user) {}
}