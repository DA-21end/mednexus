package com.mednexus.pharmacy;

import com.mednexus.common.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "medication")
@Getter
@Setter
public class Medication extends TenantEntity {

    @Column(nullable = false, length = 120)
    private String name;

    @Column(length = 40)
    private String strength;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private MedicationForm form;

    @Column(name = "dispensing_unit", nullable = false, length = 20)
    private String dispensingUnit;

    @Column(name = "reorder_level", nullable = false)
    private int reorderLevel;

    @Column(name = "unit_price", nullable = false, precision = 10, scale = 2)
    private BigDecimal unitPrice = BigDecimal.ZERO;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;
}