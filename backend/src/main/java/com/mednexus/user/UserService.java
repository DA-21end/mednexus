package com.mednexus.user;

import com.mednexus.common.ApiException;
import com.mednexus.common.ResourceNotFoundException;
import com.mednexus.institution.Institution;
import com.mednexus.institution.InstitutionRepository;
import com.mednexus.security.AuthPrincipal;
import com.mednexus.security.CurrentUser;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class UserService {

    /** Roles an Institution Admin may create and manage. */
    private static final Set<Role> STAFF_ROLES = EnumSet.of(
            Role.DOCTOR, Role.NURSE, Role.RECEPTIONIST,
            Role.LAB_TECHNICIAN, Role.PHARMACIST, Role.CASHIER);

    private final UserRepository userRepository;
    private final InstitutionRepository institutionRepository;
    private final PasswordEncoder passwordEncoder;

    @Transactional(readOnly = true)
    public List<UserDto.Response> list(Long institutionIdFilter) {
        AuthPrincipal p = CurrentUser.get();
        List<AppUser> users;
        if (p.isSuperAdmin()) {
            users = institutionIdFilter != null
                    ? userRepository.findByInstitutionIdOrderByFullNameAsc(institutionIdFilter)
                    : userRepository.findAll(Sort.by("fullName"));
        } else {
            users = userRepository.findByInstitutionIdOrderByFullNameAsc(p.institutionId());
        }
        return toResponses(users);
    }

    @Transactional
    public UserDto.Response create(UserDto.CreateRequest req) {
        AuthPrincipal p = CurrentUser.get();
        assertAssignable(p, req.role());

        Long institutionId;
        if (p.isSuperAdmin()) {
            if (req.institutionId() == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Institution is required");
            }
            Institution inst = institutionRepository.findById(req.institutionId())
                    .orElseThrow(() -> new ResourceNotFoundException("Institution", req.institutionId()));
            institutionId = inst.getId();
        } else {
            institutionId = p.institutionId();
        }

        String username = req.username().trim();
        if (userRepository.existsByUsername(username)) {
            throw new ApiException(HttpStatus.CONFLICT, "Username already exists");
        }

        AppUser u = new AppUser();
        u.setInstitutionId(institutionId);
        u.setUsername(username);
        u.setEmail(blankToNull(req.email()));
        u.setPassword(passwordEncoder.encode(req.password()));
        u.setFullName(req.fullName().trim());
        u.setRole(req.role());
        u.setActive(true);
        return toResponses(List.of(userRepository.save(u))).get(0);
    }

    @Transactional
    public UserDto.Response update(Long id, UserDto.UpdateRequest req) {
        AuthPrincipal p = CurrentUser.get();
        AppUser u = findManageable(p, id);
        assertAssignable(p, req.role());
        u.setEmail(blankToNull(req.email()));
        u.setFullName(req.fullName().trim());
        u.setRole(req.role());
        return toResponses(List.of(userRepository.save(u))).get(0);
    }

    @Transactional
    public UserDto.Response setActive(Long id, boolean active) {
        AuthPrincipal p = CurrentUser.get();
        AppUser u = findManageable(p, id);
        if (!active && u.getId().equals(p.userId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "You cannot deactivate your own account");
        }
        u.setActive(active);
        return toResponses(List.of(userRepository.save(u))).get(0);
    }

    @Transactional
    public void resetPassword(Long id, String newPassword) {
        AppUser u = findManageable(CurrentUser.get(), id);
        u.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(u);
    }

    // ---------- helpers ----------

    /** Loads the user, hiding other institutions' users and accounts the caller may not manage. */
    private AppUser findManageable(AuthPrincipal p, Long id) {
        AppUser u = userRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("User", id));
        if (!p.isSuperAdmin() && !Objects.equals(u.getInstitutionId(), p.institutionId())) {
            throw new ResourceNotFoundException("User", id);
        }
        boolean manageable = p.isSuperAdmin()
                ? u.getRole() == Role.INSTITUTION_ADMIN
                : STAFF_ROLES.contains(u.getRole());
        if (!manageable) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You cannot manage this account");
        }
        return u;
    }

    private void assertAssignable(AuthPrincipal p, Role role) {
        boolean ok = p.isSuperAdmin() ? role == Role.INSTITUTION_ADMIN : STAFF_ROLES.contains(role);
        if (!ok) {
            throw new ApiException(HttpStatus.BAD_REQUEST, p.isSuperAdmin()
                    ? "Super Admin can only create Institution Admin accounts"
                    : "Role not allowed. Choose a staff role");
        }
    }

    private List<UserDto.Response> toResponses(List<AppUser> users) {
        Set<Long> ids = users.stream().map(AppUser::getInstitutionId)
                .filter(Objects::nonNull).collect(Collectors.toSet());
        Map<Long, String> names = institutionRepository.findAllById(ids).stream()
                .collect(Collectors.toMap(Institution::getId, Institution::getName));
        return users.stream().map(u -> UserDto.Response.from(u, names.get(u.getInstitutionId()))).toList();
    }

    private String blankToNull(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }
}