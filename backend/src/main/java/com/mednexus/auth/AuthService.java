package com.mednexus.auth;

import com.mednexus.common.ApiException;
import com.mednexus.institution.Institution;
import com.mednexus.institution.InstitutionRepository;
import com.mednexus.security.AuthPrincipal;
import com.mednexus.security.CurrentUser;
import com.mednexus.security.JwtService;
import com.mednexus.user.AppUser;
import com.mednexus.user.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final InstitutionRepository institutionRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    @Transactional(readOnly = true)
    public AuthDto.LoginResponse login(AuthDto.LoginRequest req) {
        AppUser u = userRepository.findByUsername(req.username().trim())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid username or password"));

        if (!passwordEncoder.matches(req.password(), u.getPassword())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid username or password");
        }
        if (!u.isActive()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Your account is disabled");
        }

        Institution inst = null;
        if (u.getInstitutionId() != null) {
            inst = institutionRepository.findById(u.getInstitutionId())
                    .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "Institution not found"));
            if (!inst.isActive()) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Your institution is deactivated");
            }
        }
        return new AuthDto.LoginResponse(jwtService.generateToken(u), toInfo(u, inst));
    }

    @Transactional(readOnly = true)
    public AuthDto.UserInfo me() {
        AuthPrincipal p = CurrentUser.get();
        AppUser u = userRepository.findById(p.userId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "User no longer exists"));
        Institution inst = u.getInstitutionId() == null ? null
                : institutionRepository.findById(u.getInstitutionId()).orElse(null);
        return toInfo(u, inst);
    }

    @Transactional
    public void changePassword(AuthDto.ChangePasswordRequest req) {
        AppUser u = userRepository.findById(CurrentUser.get().userId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "User no longer exists"));
        if (!passwordEncoder.matches(req.currentPassword(), u.getPassword())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Current password is incorrect");
        }
        u.setPassword(passwordEncoder.encode(req.newPassword()));
        userRepository.save(u);
    }

    private AuthDto.UserInfo toInfo(AppUser u, Institution inst) {
        return new AuthDto.UserInfo(u.getId(), u.getUsername(), u.getFullName(), u.getRole(),
                u.getInstitutionId(), inst == null ? null : inst.getName());
    }
}