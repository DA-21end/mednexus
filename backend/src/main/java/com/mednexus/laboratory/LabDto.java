package com.mednexus.laboratory;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public final class LabDto {

    private LabDto() {}

    // ---------- catalog ----------

    public record TestRequest(
            @NotBlank(message = "Test name is required") @Size(max = 100) String name,
            @Size(max = 20) String code,
            @NotNull(message = "Result type is required") ResultType resultType,
            @Size(max = 20) String unit,
            @Digits(integer = 9, fraction = 3) BigDecimal refLow,
            @Digits(integer = 9, fraction = 3) BigDecimal refHigh,
            @Size(max = 100) String referenceText,
            @NotNull(message = "Price is required")
            @DecimalMin(value = "0.00", message = "Price cannot be negative")
            @Digits(integer = 8, fraction = 2) BigDecimal price) {}

    public record TestResponse(Long id, String name, String code, ResultType resultType, String unit,
                               BigDecimal refLow, BigDecimal refHigh, String referenceText,
                               String referenceRange, BigDecimal price, boolean active) {

        public static TestResponse from(LabTest t) {
            return new TestResponse(t.getId(), t.getName(), t.getCode(), t.getResultType(), t.getUnit(),
                    t.getRefLow(), t.getRefHigh(), t.getReferenceText(), rangeText(t), t.getPrice(), t.isActive());
        }
    }

    /** Human readable reference range, e.g. "70 - 99", ">= 12", or the text for text tests. */
    public static String rangeText(LabTest t) {
        if (t.getResultType() == ResultType.TEXT) return t.getReferenceText();
        BigDecimal lo = t.getRefLow();
        BigDecimal hi = t.getRefHigh();
        if (lo != null && hi != null) return plain(lo) + " - " + plain(hi);
        if (lo != null) return ">= " + plain(lo);
        if (hi != null) return "<= " + plain(hi);
        return null;
    }

    private static String plain(BigDecimal v) {
        return v.stripTrailingZeros().toPlainString();
    }

    // ---------- orders ----------

    public record OrderRequest(
            @NotNull(message = "Consultation is required") Long encounterId,
            @NotEmpty(message = "Select at least one test") @Size(max = 20, message = "Maximum 20 tests per order")
            List<Long> testIds,
            LabPriority priority,
            @Size(max = 200) String clinicalNote) {}

    public record ResultRequest(
            @NotBlank(message = "Result value is required") @Size(max = 200) String value,
            ResultFlag flag,
            @Size(max = 500) String comments) {}

    public record CancelRequest(@Size(max = 200) String reason) {}

    public record ResultResponse(String value, String unit, String referenceRange, ResultFlag flag,
                                 String comments, String technicianName, LocalDateTime resultedAt) {}

    public record OrderResponse(
            Long id, Long encounterId, Long patientId, String patientName, String patientMrn,
            Long testId, String testName, ResultType resultType, String unit, String referenceRange,
            LabPriority priority, LabOrderStatus status, String clinicalNote, String cancelReason,
            Long orderedById, String orderedByName, LocalDateTime orderedAt, LocalDateTime collectedAt,
            ResultResponse result) {}
}