package com.mednexus.pharmacy;

import com.mednexus.common.TenantEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "stock_movement")
@Getter
@Setter
public class StockMovement extends TenantEntity {

    @Column(name = "medication_id", nullable = false)
    private Long medicationId;

    @Column(name = "batch_id", nullable = false)
    private Long batchId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private MovementType type;

    @Column(nullable = false)
    private int quantity;

    /** For DISPENSE: the prescription item that caused the movement. */
    @Column(name = "reference_id")
    private Long referenceId;

    @Column(length = 200)
    private String reason;

    @Column(name = "created_by")
    private Long createdBy;
}