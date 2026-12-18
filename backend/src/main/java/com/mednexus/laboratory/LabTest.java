package com.mednexus.laboratory;

import com.mednexus.common.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "lab_test")
@Getter
@Setter
public class LabTest extends TenantEntity {

    @Column(nullable = false, length = 100)
    private String name;

    @Column(length = 20)
    private String code;

    @Enumerated(EnumType.STRING)
    @Column(name = "result_type", nullable = false, length = 10)
    private ResultType resultType;

    @Column(length = 20)
    private String unit;

    @Column(name = "ref_low", precision = 12, scale = 3)
    private BigDecimal refLow;

    @Column(name = "ref_high", precision = 12, scale = 3)
    private BigDecimal refHigh;

    @Column(name = "reference_text", length = 100)
    private String referenceText;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal price = BigDecimal.ZERO;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;
}