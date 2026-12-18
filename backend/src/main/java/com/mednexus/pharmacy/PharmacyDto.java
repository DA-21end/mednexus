package com.mednexus.pharmacy;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;

public final class PharmacyDto {

    private PharmacyDto() {}

    /** e.g. "Amoxicillin 500 mg Capsule" */
    public static String label(Medication m) {
        String f = m.getForm().name();
        String form = f.charAt(0) + f.substring(1).toLowerCase();
        return m.getName() + (m.getStrength() == null ? "" : " " + m.getStrength()) + " " + form;
    }

    // ---------- medicines ----------

    public record MedicationRequest(
            @NotBlank(message = "Medicine name is required") @Size(max = 120) String name,
            @Size(max = 40) String strength,
            @NotNull(message = "Form is required") MedicationForm form,
            @NotBlank(message = "Dispensing unit is required") @Size(max = 20) String dispensingUnit,
            @NotNull(message = "Reorder level is required")
            @Min(value = 0, message = "Reorder level cannot be negative")
            @Max(value = 1000000) Integer reorderLevel,
            @NotNull(message = "Price is required")
            @DecimalMin(value = "0.00", message = "Price cannot be negative")
            @Digits(integer = 8, fraction = 2) BigDecimal unitPrice) {}

    public record MedicationResponse(Long id, String name, String strength, MedicationForm form, String label,
                                     String dispensingUnit, int reorderLevel, BigDecimal unitPrice,
                                     boolean active, int available, boolean lowStock) {

        public static MedicationResponse from(Medication m, int available) {
            boolean low = m.isActive() && m.getReorderLevel() > 0 && available <= m.getReorderLevel();
            return new MedicationResponse(m.getId(), m.getName(), m.getStrength(), m.getForm(), PharmacyDto.label(m),
                    m.getDispensingUnit(), m.getReorderLevel(), m.getUnitPrice(), m.isActive(), available, low);
        }
    }

    // ---------- stock ----------

    public record BatchRequest(
            @NotNull(message = "Medicine is required") Long medicationId,
            @NotBlank(message = "Batch number is required") @Size(max = 50) String batchNo,
            @NotNull(message = "Expiry date is required")
            @Future(message = "Expiry date must be in the future") LocalDate expiryDate,
            @NotNull(message = "Quantity is required")
            @Min(value = 1, message = "Quantity must be at least 1")
            @Max(value = 1000000) Integer quantity,
            @DecimalMin(value = "0.00") @Digits(integer = 8, fraction = 2) BigDecimal unitCost,
            @Size(max = 120) String supplier) {}

    public record WriteOffRequest(
            @NotNull(message = "Quantity is required") @Min(value = 1, message = "Quantity must be at least 1") Integer quantity,
            @NotBlank(message = "A reason is required") @Size(max = 200) String reason) {}

    public record BatchResponse(Long id, Long medicationId, String medicationName, String batchNo,
                                LocalDate expiryDate, int quantityReceived, int quantityRemaining,
                                BigDecimal unitCost, String supplier, LocalDateTime receivedAt,
                                boolean expired, long daysToExpiry) {

        public static BatchResponse from(StockBatch b, String medicationName, LocalDate today) {
            return new BatchResponse(b.getId(), b.getMedicationId(), medicationName, b.getBatchNo(),
                    b.getExpiryDate(), b.getQuantityReceived(), b.getQuantityRemaining(), b.getUnitCost(),
                    b.getSupplier(), b.getReceivedAt(), b.getExpiryDate().isBefore(today),
                    ChronoUnit.DAYS.between(today, b.getExpiryDate()));
        }
    }

    public record Alerts(List<MedicationResponse> lowStock, List<BatchResponse> expiringSoon,
                         List<BatchResponse> expired) {}
}