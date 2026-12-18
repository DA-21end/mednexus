package com.mednexus.pharmacy;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public final class PrescriptionDto {

    private PrescriptionDto() {}

    public record ItemRequest(
            @NotNull(message = "Select a medicine") Long medicationId,
            @NotBlank(message = "Dosage is required") @Size(max = 100) String dosage,
            @NotBlank(message = "Frequency is required") @Size(max = 100) String frequency,
            @NotBlank(message = "Duration is required") @Size(max = 50) String duration,
            @NotNull(message = "Quantity is required")
            @Min(value = 1, message = "Quantity must be at least 1")
            @Max(value = 10000, message = "Quantity is too large") Integer quantity,
            @Size(max = 200) String instructions) {}

    public record CreateRequest(
            @NotNull(message = "Consultation is required") Long encounterId,
            @NotEmpty(message = "Add at least one medicine") @Size(max = 15, message = "Maximum 15 medicines")
            List<@Valid ItemRequest> items,
            @Size(max = 300) String notes) {}

    public record DispenseItem(
            @NotNull Long itemId,
            @NotNull @Min(value = 0, message = "Quantity cannot be negative") Integer quantity) {}

    public record DispenseRequest(@NotEmpty List<@Valid DispenseItem> items) {}

    public record CancelRequest(@Size(max = 200) String reason) {}

    public record ItemResponse(Long id, Long medicationId, String medicationName, String dosage,
                               String frequency, String duration, String instructions,
                               int quantity, int quantityDispensed, int remaining, BigDecimal unitPrice) {

        public static ItemResponse from(PrescriptionItem i) {
            return new ItemResponse(i.getId(), i.getMedicationId(), i.getMedicationName(), i.getDosage(),
                    i.getFrequency(), i.getDuration(), i.getInstructions(), i.getQuantity(),
                    i.getQuantityDispensed(), i.getQuantity() - i.getQuantityDispensed(), i.getUnitPrice());
        }
    }

    public record Response(Long id, Long encounterId, Long patientId, String patientName, String patientMrn,
                           Long doctorId, String doctorName, PrescriptionStatus status, String notes,
                           LocalDateTime prescribedAt, String dispensedByName, LocalDateTime dispensedAt,
                           String cancelReason, List<ItemResponse> items) {}
}