package com.mednexus.laboratory;

import com.mednexus.common.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "lab_order")
@Getter
@Setter
public class LabOrder extends TenantEntity {

    @Column(name = "encounter_id", nullable = false)
    private Long encounterId;

    @Column(name = "patient_id", nullable = false)
    private Long patientId;

    @Column(name = "test_id", nullable = false)
    private Long testId;

    /** Snapshots: later catalog edits never change past orders. */
    @Column(name = "test_name", nullable = false, length = 100)
    private String testName;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal price;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private LabPriority priority = LabPriority.ROUTINE;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private LabOrderStatus status = LabOrderStatus.ORDERED;

    @Column(name = "clinical_note", length = 200)
    private String clinicalNote;

    @Column(name = "cancel_reason", length = 200)
    private String cancelReason;

    @Column(name = "ordered_by", nullable = false)
    private Long orderedBy;

    @Column(name = "ordered_at", nullable = false)
    private LocalDateTime orderedAt;

    @Column(name = "collected_at")
    private LocalDateTime collectedAt;

    @Column(name = "collected_by")
    private Long collectedBy;
}