package com.mednexus.pharmacy;

import com.mednexus.common.ApiException;
import com.mednexus.common.PageResponse;
import com.mednexus.common.ResourceNotFoundException;
import com.mednexus.security.AuthPrincipal;
import com.mednexus.security.CurrentUser;
import com.mednexus.user.Role;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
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

@Service
@RequiredArgsConstructor
public class PharmacyService {

    private static final ZoneId CLINIC_ZONE = ZoneId.of("Africa/Addis_Ababa");
    private static final int EXPIRY_WARNING_DAYS = 90;
    private static final Set<Role> CATALOG_MANAGERS = EnumSet.of(Role.INSTITUTION_ADMIN, Role.PHARMACIST);

    private final MedicationRepository medicationRepository;
    private final StockBatchRepository batchRepository;
    private final StockMovementRepository movementRepository;

    // ================================================================ medicines

    @Transactional(readOnly = true)
    public List<PharmacyDto.MedicationResponse> listMedications(boolean includeInactive) {
        AuthPrincipal p = CurrentUser.get();
        Long iid = tenantId(p);
        boolean all = includeInactive && CATALOG_MANAGERS.contains(p.role());
        List<Medication> meds = all
                ? medicationRepository.findByInstitutionIdOrderByNameAsc(iid)
                : medicationRepository.findByInstitutionIdAndActiveTrueOrderByNameAsc(iid);
        Map<Long, Integer> available = availability(iid);
        return meds.stream()
                .map(m -> PharmacyDto.MedicationResponse.from(m, available.getOrDefault(m.getId(), 0)))
                .toList();
    }

    @Transactional
    public PharmacyDto.MedicationResponse createMedication(PharmacyDto.MedicationRequest req) {
        Long iid = tenantId(CurrentUser.get());
        assertNotDuplicate(iid, req, -1L);
        Medication m = new Medication();
        m.setInstitutionId(iid);
        applyMedication(m, req);
        return PharmacyDto.MedicationResponse.from(medicationRepository.save(m), 0);
    }

    @Transactional
    public PharmacyDto.MedicationResponse updateMedication(Long id, PharmacyDto.MedicationRequest req) {
        Long iid = tenantId(CurrentUser.get());
        Medication m = findMedication(id, iid);
        assertNotDuplicate(iid, req, id);
        applyMedication(m, req);
        medicationRepository.save(m);
        return PharmacyDto.MedicationResponse.from(m, availability(iid).getOrDefault(id, 0));
    }

    @Transactional
    public PharmacyDto.MedicationResponse setMedicationActive(Long id, boolean active) {
        Long iid = tenantId(CurrentUser.get());
        Medication m = findMedication(id, iid);
        m.setActive(active);
        medicationRepository.save(m);
        return PharmacyDto.MedicationResponse.from(m, availability(iid).getOrDefault(id, 0));
    }

    // ================================================================ stock

    @Transactional
    public PharmacyDto.BatchResponse receive(PharmacyDto.BatchRequest req) {
        AuthPrincipal p = CurrentUser.get();
        Long iid = tenantId(p);
        Medication med = findMedication(req.medicationId(), iid);
        if (!med.isActive()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This medicine is inactive");
        }
        String batchNo = req.batchNo().trim();
        if (batchRepository.existsByInstitutionIdAndMedicationIdAndBatchNoIgnoreCase(iid, med.getId(), batchNo)) {
            throw new ApiException(HttpStatus.CONFLICT, "This batch number already exists for this medicine");
        }

        StockBatch b = new StockBatch();
        b.setInstitutionId(iid);
        b.setMedicationId(med.getId());
        b.setBatchNo(batchNo);
        b.setExpiryDate(req.expiryDate());
        b.setQuantityReceived(req.quantity());
        b.setQuantityRemaining(req.quantity());
        b.setUnitCost(req.unitCost());
        b.setSupplier(blankToNull(req.supplier()));
        b.setReceivedAt(LocalDateTime.now(CLINIC_ZONE).withNano(0));
        b.setReceivedBy(p.userId());
        try {
            b = batchRepository.saveAndFlush(b);
        } catch (DataIntegrityViolationException ex) {
            throw new ApiException(HttpStatus.CONFLICT, "This batch number already exists for this medicine");
        }
        movement(iid, med.getId(), b.getId(), MovementType.RECEIVE, req.quantity(), null,
                "Stock received", p.userId());
        return PharmacyDto.BatchResponse.from(b, PharmacyDto.label(med), today());
    }

    @Transactional(readOnly = true)
    public PageResponse<PharmacyDto.BatchResponse> listBatches(Long medicationId, boolean inStockOnly,
                                                               int page, int size) {
        Long iid = tenantId(CurrentUser.get());
        Specification<StockBatch> spec = (root, query, cb) -> {
            List<Predicate> ps = new ArrayList<>();
            ps.add(cb.equal(root.get("institutionId"), iid));
            if (medicationId != null) ps.add(cb.equal(root.get("medicationId"), medicationId));
            if (inStockOnly) ps.add(cb.greaterThan(root.<Integer>get("quantityRemaining"), 0));
            return cb.and(ps.toArray(new Predicate[0]));
        };
        Sort sort = Sort.by(Sort.Direction.ASC, "expiryDate").and(Sort.by(Sort.Direction.ASC, "id"));
        Page<StockBatch> result = batchRepository.findAll(spec, PageRequest.of(page, size, sort));
        return new PageResponse<>(toBatchResponses(result.getContent(), iid), result.getNumber(),
                result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    @Transactional
    public PharmacyDto.BatchResponse writeOff(Long batchId, PharmacyDto.WriteOffRequest req) {
        AuthPrincipal p = CurrentUser.get();
        Long iid = tenantId(p);
        StockBatch b = batchRepository.findForUpdate(batchId, iid)
                .orElseThrow(() -> new ResourceNotFoundException("Batch", batchId));
        if (req.quantity() > b.getQuantityRemaining()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Quantity exceeds the remaining stock of this batch");
        }
        b.setQuantityRemaining(b.getQuantityRemaining() - req.quantity());
        batchRepository.save(b);
        movement(iid, b.getMedicationId(), b.getId(), MovementType.WRITE_OFF, req.quantity(), null,
                req.reason().trim(), p.userId());
        return toBatchResponses(List.of(b), iid).get(0);
    }

    @Transactional(readOnly = true)
    public PharmacyDto.Alerts alerts() {
        Long iid = tenantId(CurrentUser.get());
        LocalDate today = today();

        Map<Long, Integer> available = availability(iid);
        List<PharmacyDto.MedicationResponse> low = medicationRepository
                .findByInstitutionIdAndActiveTrueOrderByNameAsc(iid).stream()
                .map(m -> PharmacyDto.MedicationResponse.from(m, available.getOrDefault(m.getId(), 0)))
                .filter(PharmacyDto.MedicationResponse::lowStock)
                .toList();

        List<PharmacyDto.BatchResponse> all = toBatchResponses(
                batchRepository.findExpiringUntil(iid, today.plusDays(EXPIRY_WARNING_DAYS)), iid);
        return new PharmacyDto.Alerts(low,
                all.stream().filter(b -> !b.expired()).toList(),
                all.stream().filter(PharmacyDto.BatchResponse::expired).toList());
    }

    // ================================================================ helpers

    private Medication findMedication(Long id, Long iid) {
        return medicationRepository.findByIdAndInstitutionId(id, iid)
                .orElseThrow(() -> new ResourceNotFoundException("Medicine", id));
    }

    private Long tenantId(AuthPrincipal p) {
        if (p.institutionId() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This action requires an institution account");
        }
        return p.institutionId();
    }

    private LocalDate today() {
        return LocalDate.now(CLINIC_ZONE);
    }

    private Map<Long, Integer> availability(Long iid) {
        Map<Long, Integer> map = new HashMap<>();
        for (Object[] row : batchRepository.availableByMedication(iid, today())) {
            map.put((Long) row[0], ((Number) row[1]).intValue());
        }
        return map;
    }

    private void assertNotDuplicate(Long iid, PharmacyDto.MedicationRequest r, Long excludeId) {
        String strength = r.strength() == null ? "" : r.strength().trim();
        if (medicationRepository.existsDuplicate(iid, r.name().trim(), strength, r.form(), excludeId)) {
            throw new ApiException(HttpStatus.CONFLICT, "This medicine (name, strength and form) already exists");
        }
    }

    private void applyMedication(Medication m, PharmacyDto.MedicationRequest r) {
        m.setName(r.name().trim());
        m.setStrength(blankToNull(r.strength()));
        m.setForm(r.form());
        m.setDispensingUnit(r.dispensingUnit().trim());
        m.setReorderLevel(r.reorderLevel());
        m.setUnitPrice(r.unitPrice());
    }

    private void movement(Long iid, Long medicationId, Long batchId, MovementType type, int qty,
                          Long referenceId, String reason, Long userId) {
        StockMovement m = new StockMovement();
        m.setInstitutionId(iid);
        m.setMedicationId(medicationId);
        m.setBatchId(batchId);
        m.setType(type);
        m.setQuantity(qty);
        m.setReferenceId(referenceId);
        m.setReason(reason);
        m.setCreatedBy(userId);
        movementRepository.save(m);
    }

    private List<PharmacyDto.BatchResponse> toBatchResponses(List<StockBatch> batches, Long iid) {
        if (batches.isEmpty()) return List.of();
        Map<Long, Medication> meds = medicationRepository
                .findAllById(batches.stream().map(StockBatch::getMedicationId).collect(Collectors.toSet())).stream()
                .collect(Collectors.toMap(Medication::getId, Function.identity()));
        LocalDate today = today();
        return batches.stream().map(b -> PharmacyDto.BatchResponse.from(
                b, meds.containsKey(b.getMedicationId()) ? PharmacyDto.label(meds.get(b.getMedicationId())) : null,
                today)).toList();
    }

    private String blankToNull(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }
}