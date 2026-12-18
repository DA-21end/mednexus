package com.mednexus.pharmacy;

import com.mednexus.clinical.Encounter;
import com.mednexus.clinical.EncounterRepository;
import com.mednexus.clinical.EncounterStatus;
import com.mednexus.common.ApiException;
import com.mednexus.common.PageResponse;
import com.mednexus.common.ResourceNotFoundException;
import com.mednexus.patient.Patient;
import com.mednexus.patient.PatientRepository;
import com.mednexus.security.AuthPrincipal;
import com.mednexus.security.CurrentUser;
import com.mednexus.user.AppUser;
import com.mednexus.user.Role;
import com.mednexus.user.UserRepository;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

import static com.mednexus.pharmacy.PrescriptionStatus.*;

@Service
@RequiredArgsConstructor
public class PrescriptionService {

    private static final ZoneId CLINIC_ZONE = ZoneId.of("Africa/Addis_Ababa");
    private static final List<PrescriptionStatus> OPEN_STATUSES = List.of(PENDING, PARTIALLY_DISPENSED);

    private final PrescriptionRepository prescriptionRepository;
    private final PrescriptionItemRepository itemRepository;
    private final MedicationRepository medicationRepository;
    private final StockBatchRepository batchRepository;
    private final StockMovementRepository movementRepository;
    private final EncounterRepository encounterRepository;
    private final PatientRepository patientRepository;
    private final UserRepository userRepository;

    // ================================================================ queries

    @Transactional(readOnly = true)
    public PageResponse<PrescriptionDto.Response> list(Long encounterId, Long patientId, PrescriptionStatus status,
                                                       boolean pending, int page, int size) {
        AuthPrincipal p = CurrentUser.get();
        Long iid = tenantId(p);
        // A doctor without a patient/consultation filter sees only their own prescriptions
        Long doctorFilter = (p.role() == Role.DOCTOR && encounterId == null && patientId == null)
                ? p.userId() : null;

        Specification<Prescription> spec = (root, query, cb) -> {
            List<Predicate> ps = new ArrayList<>();
            ps.add(cb.equal(root.get("institutionId"), iid));
            if (encounterId != null) ps.add(cb.equal(root.get("encounterId"), encounterId));
            if (patientId != null) ps.add(cb.equal(root.get("patientId"), patientId));
            if (status != null) ps.add(cb.equal(root.get("status"), status));
            if (pending) ps.add(root.get("status").in(OPEN_STATUSES));
            if (doctorFilter != null) ps.add(cb.equal(root.get("doctorId"), doctorFilter));
            return cb.and(ps.toArray(new Predicate[0]));
        };

        // Worklist: oldest first. With a patient/consultation filter: newest first.
        Sort sort = (encounterId != null || patientId != null)
                ? Sort.by(Sort.Direction.DESC, "prescribedAt").and(Sort.by(Sort.Direction.DESC, "id"))
                : Sort.by(Sort.Direction.ASC, "prescribedAt").and(Sort.by(Sort.Direction.ASC, "id"));

        Page<Prescription> result = prescriptionRepository.findAll(spec, PageRequest.of(page, size, sort));
        return new PageResponse<>(toResponses(result.getContent()), result.getNumber(), result.getSize(),
                result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public PrescriptionDto.Response get(Long id) {
        Long iid = tenantId(CurrentUser.get());
        return toResponses(List.of(find(id, iid))).get(0);
    }

    // ================================================================ prescribing

    @Transactional
    public PrescriptionDto.Response create(PrescriptionDto.CreateRequest req) {
        AuthPrincipal p = CurrentUser.get();
        Long iid = tenantId(p);

        Encounter enc = encounterRepository.findByIdAndInstitutionId(req.encounterId(), iid)
                .orElseThrow(() -> new ResourceNotFoundException("Consultation", req.encounterId()));
        if (enc.getStatus() != EncounterStatus.OPEN) {
            throw new ApiException(HttpStatus.CONFLICT, "Prescriptions can only be written during an open consultation");
        }
        if (!enc.getDoctorId().equals(p.userId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the assigned doctor can prescribe");
        }

        Set<Long> medIds = new LinkedHashSet<>();
        for (PrescriptionDto.ItemRequest i : req.items()) {
            if (!medIds.add(i.medicationId())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "The same medicine is listed more than once");
            }
        }
        Map<Long, Medication> meds = medicationRepository.findAllById(medIds).stream()
                .filter(m -> iid.equals(m.getInstitutionId()) && m.isActive())
                .collect(Collectors.toMap(Medication::getId, Function.identity()));
        if (meds.size() != medIds.size()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "One or more selected medicines are not available");
        }

        Prescription rx = new Prescription();
        rx.setInstitutionId(iid);
        rx.setEncounterId(enc.getId());
        rx.setPatientId(enc.getPatientId());
        rx.setDoctorId(p.userId());
        rx.setStatus(PENDING);
        rx.setNotes(blankToNull(req.notes()));
        rx.setPrescribedAt(LocalDateTime.now(CLINIC_ZONE).withNano(0));
        rx = prescriptionRepository.saveAndFlush(rx);

        List<PrescriptionItem> items = new ArrayList<>();
        for (PrescriptionDto.ItemRequest i : req.items()) {
            Medication m = meds.get(i.medicationId());
            PrescriptionItem it = new PrescriptionItem();
            it.setInstitutionId(iid);
            it.setPrescriptionId(rx.getId());
            it.setMedicationId(m.getId());
            it.setMedicationName(PharmacyDto.label(m));
            it.setDosage(i.dosage().trim());
            it.setFrequency(i.frequency().trim());
            it.setDuration(i.duration().trim());
            it.setInstructions(blankToNull(i.instructions()));
            it.setQuantity(i.quantity());
            it.setQuantityDispensed(0);
            it.setUnitPrice(m.getUnitPrice());
            items.add(it);
        }
        itemRepository.saveAll(items);
        return toResponses(List.of(rx)).get(0);
    }

    // ================================================================ dispensing (FEFO)

    @Transactional
    public PrescriptionDto.Response dispense(Long id, PrescriptionDto.DispenseRequest req) {
        AuthPrincipal p = CurrentUser.get();
        Long iid = tenantId(p);

        Prescription rx = prescriptionRepository.findForUpdate(id, iid)
                .orElseThrow(() -> new ResourceNotFoundException("Prescription", id));
        if (!OPEN_STATUSES.contains(rx.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "This prescription can no longer be dispensed");
        }

        List<PrescriptionItem> items = itemRepository.findByPrescriptionIdOrderByIdAsc(rx.getId());
        Map<Long, PrescriptionItem> byId = items.stream()
                .collect(Collectors.toMap(PrescriptionItem::getId, Function.identity()));

        // 1) validate the request
        Map<Long, Integer> wanted = new LinkedHashMap<>();
        Set<Long> seen = new HashSet<>();
        for (PrescriptionDto.DispenseItem d : req.items()) {
            PrescriptionItem it = byId.get(d.itemId());
            if (it == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid prescription item");
            }
            if (!seen.add(d.itemId())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "An item was listed more than once");
            }
            if (d.quantity() == 0) continue;
            if (d.quantity() > it.getQuantity() - it.getQuantityDispensed()) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "Cannot dispense more than the remaining quantity of " + it.getMedicationName());
            }
            wanted.put(it.getId(), d.quantity());
        }
        if (wanted.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Enter a quantity to dispense for at least one item");
        }

        // 2) take stock: earliest expiry first; any shortage throws and rolls back everything
        LocalDate today = LocalDate.now(CLINIC_ZONE);
        for (Map.Entry<Long, Integer> e : wanted.entrySet()) {
            PrescriptionItem it = byId.get(e.getKey());
            int left = e.getValue();
            List<StockBatch> batches = batchRepository.lockUsableBatches(iid, it.getMedicationId(), today);
            for (StockBatch b : batches) {
                if (left == 0) break;
                int take = Math.min(left, b.getQuantityRemaining());
                b.setQuantityRemaining(b.getQuantityRemaining() - take);
                recordDispense(iid, it, b, take, p.userId());
                left -= take;
            }
            if (left > 0) {
                throw new ApiException(HttpStatus.CONFLICT, "Not enough usable stock for "
                        + it.getMedicationName() + " (short by " + left + ")");
            }
            it.setQuantityDispensed(it.getQuantityDispensed() + e.getValue());
        }

        // 3) update the prescription status
        boolean complete = items.stream().allMatch(i -> i.getQuantityDispensed() >= i.getQuantity());
        rx.setStatus(complete ? DISPENSED : PARTIALLY_DISPENSED);
        rx.setDispensedBy(p.userId());
        rx.setDispensedAt(LocalDateTime.now(CLINIC_ZONE).withNano(0));
        prescriptionRepository.save(rx);
        return toResponses(List.of(rx)).get(0);
    }

    @Transactional
    public PrescriptionDto.Response cancel(Long id, String reason) {
        AuthPrincipal p = CurrentUser.get();
        Long iid = tenantId(p);
        Prescription rx = prescriptionRepository.findForUpdate(id, iid)
                .orElseThrow(() -> new ResourceNotFoundException("Prescription", id));

        if (!OPEN_STATUSES.contains(rx.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "Only open prescriptions can be cancelled");
        }
        boolean ownerDoctor = p.role() == Role.DOCTOR && rx.getDoctorId().equals(p.userId())
                && rx.getStatus() == PENDING;
        if (!ownerDoctor && p.role() != Role.PHARMACIST) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You cannot cancel this prescription");
        }
        rx.setStatus(CANCELLED);
        rx.setCancelReason(blankToNull(reason));
        prescriptionRepository.save(rx);
        return toResponses(List.of(rx)).get(0);
    }

    // ================================================================ helpers

    private void recordDispense(Long iid, PrescriptionItem it, StockBatch b, int qty, Long userId) {
        StockMovement m = new StockMovement();
        m.setInstitutionId(iid);
        m.setMedicationId(it.getMedicationId());
        m.setBatchId(b.getId());
        m.setType(MovementType.DISPENSE);
        m.setQuantity(qty);
        m.setReferenceId(it.getId());
        m.setReason("Dispensed");
        m.setCreatedBy(userId);
        movementRepository.save(m);
    }

    private Prescription find(Long id, Long iid) {
        return prescriptionRepository.findByIdAndInstitutionId(id, iid)
                .orElseThrow(() -> new ResourceNotFoundException("Prescription", id));
    }

    private Long tenantId(AuthPrincipal p) {
        if (p.institutionId() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This action requires an institution account");
        }
        return p.institutionId();
    }

    private List<PrescriptionDto.Response> toResponses(List<Prescription> list) {
        if (list.isEmpty()) return List.of();

        Map<Long, List<PrescriptionItem>> items = itemRepository
                .findByPrescriptionIdInOrderByIdAsc(list.stream().map(Prescription::getId).toList()).stream()
                .collect(Collectors.groupingBy(PrescriptionItem::getPrescriptionId));
        Map<Long, Patient> patients = patientRepository
                .findAllById(list.stream().map(Prescription::getPatientId).collect(Collectors.toSet())).stream()
                .collect(Collectors.toMap(Patient::getId, Function.identity()));

        Set<Long> userIds = new HashSet<>();
        list.forEach(r -> {
            userIds.add(r.getDoctorId());
            if (r.getDispensedBy() != null) userIds.add(r.getDispensedBy());
        });
        Map<Long, AppUser> users = userRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(AppUser::getId, Function.identity()));

        return list.stream().map(r -> {
            Patient pt = patients.get(r.getPatientId());
            AppUser doctor = users.get(r.getDoctorId());
            AppUser pharmacist = r.getDispensedBy() == null ? null : users.get(r.getDispensedBy());
            return new PrescriptionDto.Response(
                    r.getId(), r.getEncounterId(), r.getPatientId(),
                    pt == null ? null : pt.getFirstName() + " " + pt.getLastName(),
                    pt == null ? null : pt.getMrn(),
                    r.getDoctorId(), doctor == null ? null : doctor.getFullName(),
                    r.getStatus(), r.getNotes(), r.getPrescribedAt(),
                    pharmacist == null ? null : pharmacist.getFullName(), r.getDispensedAt(),
                    r.getCancelReason(),
                    items.getOrDefault(r.getId(), List.of()).stream().map(PrescriptionDto.ItemResponse::from).toList());
        }).toList();
    }

    private String blankToNull(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }
}