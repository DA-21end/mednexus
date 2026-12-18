package com.mednexus.security;

import com.mednexus.user.Role;

/** The authenticated user as read from the JWT (no database call per request). */
public record AuthPrincipal(Long userId, String username, Role role, Long institutionId) {

    public boolean isSuperAdmin() {
        return role == Role.SUPER_ADMIN;
    }
}