package com.mednexus.pharmacy;

import com.mednexus.common.TenantEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "prescription_item")
@Getter
@Setter
public class PrescriptionItem extends TenantEntity {

    @Column(name = "prescription_id", nullable = false)
    private Long prescriptionId;

    @Column(name = "medication_id", nullable = false)
    private Long medicationId;

    @Column(name = "medication_name", nullable = false, length = 200)
    private String medicationName;

    @Column(nullable = false, length = 100)
    private String dosage;

    @Column(nullable = false, length = 100)
    private String frequency;

    @Column(nullable = false, length = 50)
    private String duration;

    @Column(length = 200)
    private String instructions;

    @Column(nullable = false)
    private int quantity;

    @Column(name = "quantity_dispensed", nullable = false)
    private int quantityDispensed;

    @Column(name = "unit_price", nullable = false, precision = 10, scale = 2)
    private BigDecimal unitPrice;
}