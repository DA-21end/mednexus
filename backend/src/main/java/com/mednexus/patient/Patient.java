package com.mednexus.patient;

import com.mednexus.common.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDate;

@Entity
@Table(name = "patient")
@Getter
@Setter
public class Patient extends TenantEntity {

    @Column(nullable = false, length = 20)
    private String mrn;

    @Column(name = "first_name", nullable = false, length = 60)
    private String firstName;

    @Column(name = "last_name", nullable = false, length = 60)
    private String lastName;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Gender gender;

    @Column(name = "date_of_birth", nullable = false)
    private LocalDate dateOfBirth;

    @Column(nullable = false, length = 20)
    private String phone;

    @Column(length = 200)
    private String address;

    @Column(name = "blood_type", length = 3)
    private String bloodType;

    @Column(name = "emergency_contact", length = 120)
    private String emergencyContact;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;
}