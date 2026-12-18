package com.mednexus.user;

import com.mednexus.common.BaseEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "app_user")
@Getter
@Setter
public class AppUser extends BaseEntity {

    /** null for the Super Admin (belongs to no institution). */
    @Column(name = "institution_id")
    private Long institutionId;

    @Column(nullable = false, unique = true, length = 50)
    private String username;

    @Column(length = 120)
    private String email;

    @Column(nullable = false, length = 128)
    private String password;

    @Column(name = "full_name", nullable = false, length = 120)
    private String fullName;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private Role role;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;
}