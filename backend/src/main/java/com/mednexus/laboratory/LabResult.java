package com.mednexus.laboratory;

import com.mednexus.common.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "lab_result")
@Getter
@Setter
public class LabResult extends TenantEntity {

    @Column(name = "lab_order_id", nullable = false, unique = true)
    private Long labOrderId;

    @Column(name = "result_value", nullable = false, length = 200)
    private String resultValue;

    @Column(length = 20)
    private String unit;

    @Column(name = "reference_range", length = 100)
    private String referenceRange;

    @Enumerated(EnumType.STRING)
    @Column(length = 10)
    private ResultFlag flag;

    @Column(length = 500)
    private String comments;

    @Column(name = "technician_id", nullable = false)
    private Long technicianId;

    @Column(name = "resulted_at", nullable = false)
    private LocalDateTime resultedAt;
}