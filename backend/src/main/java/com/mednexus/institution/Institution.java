package com.mednexus.institution;

import com.mednexus.common.BaseEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "institution")
@Getter
@Setter
public class Institution extends BaseEntity {

    @Column(nullable = false, length = 150)
    private String name;

    @Column(length = 30)
    private String type;

    @Column(length = 60)
    private String region;

    @Column(length = 60)
    private String city;

    @Column(length = 20)
    private String phone;

    @Column(name = "license_no", unique = true, length = 50)
    private String licenseNo;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;
}