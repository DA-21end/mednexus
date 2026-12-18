package com.mednexus.auth;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/login")
    public AuthDto.LoginResponse login(@Valid @RequestBody AuthDto.LoginRequest req) {
        return authService.login(req);
    }

    @GetMapping("/me")
    public AuthDto.UserInfo me() {
        return authService.me();
    }

    @PostMapping("/change-password")
    public void changePassword(@Valid @RequestBody AuthDto.ChangePasswordRequest req) {
        authService.changePassword(req);
    }
}