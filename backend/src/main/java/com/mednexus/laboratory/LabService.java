package com.mednexus.laboratory;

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
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

import static com.mednexus.laboratory.LabOrderStatus.*;

@Service
@RequiredArgsConstructor
public class LabService {

    private static final ZoneId CLINIC_ZONE = ZoneId.of("Africa/Addis_Ababa");
    private static final List<LabOrderStatus> PENDING = List.of(ORDERED, SAMPLE_COLLECTED);
    private static final Set<Role> CATALOG_MANAGERS = EnumSet.of(Role.INSTITUTION_ADMIN, Role.LAB_TECHNICIAN);

    private record Seed(String name, String code, ResultType type, String unit,
                        String low, String high, String text) {}

    /** General adult values. Each institution should confirm them against its own laboratory. */
    private static final List<Seed> DEFAULT_TESTS = List.of(
            new Seed("Hemoglobin", "HGB", ResultType.NUMERIC, "g/dL", "12.0", "17.5", null),
            new Seed("White blood cell count", "WBC", ResultType.NUMERIC, "/µL", "4000", "11000", null),
            new Seed("Platelet count", "PLT", ResultType.NUMERIC, "/µL", "150000", "450000", null),
            new Seed("Fasting blood sugar", "FBS", ResultType.NUMERIC, "mg/dL", "70", "99", null),
            new Seed("Random blood sugar", "RBS", ResultType.NUMERIC, "mg/dL", "70", "140", null),
            new Seed("Malaria blood film", "MBF", ResultType.TEXT, null, null, null, "Negative"),
            new Seed("Urine pregnancy test", "UPT", ResultType.TEXT, null, null, null, "Negative"),
            new Seed("Stool examination", "STOOL", ResultType.TEXT, null, null, null, "No ova or parasites seen"));

    private final LabTestRepository testRepository;
    private final LabOrderRepository orderRepository;
    private final LabResultRepository resultRepository;
    private final EncounterRepository encounterRepository;
    private final PatientRepository patientRepository;
    private final UserRepository userRepository;

    // ================================================================ catalog

    @Transactional(readOnly = true)
    public List<LabDto.TestResponse> listTests(boolean includeInactive) {
        AuthPrincipal p = CurrentUser.get();
        Long iid = tenantId(p);
        boolean all = includeInactive && CATALOG_MANAGERS.contains(p.role());
        List<LabTest> tests = all
                ? testRepository.findByInstitutionIdOrderByNameAsc(iid)
                : testRepository.findByInstitutionIdAndActiveTrueOrderByNameAsc(iid);
        return tests.stream().map(LabDto.TestResponse::from).toList();
    }

    @Transactional
    public LabDto.TestResponse createTest(LabDto.TestRequest req) {
        Long iid = tenantId(CurrentUser.get());
        String name = req.name().trim();
        if (testRepository.existsByInstitutionIdAndNameIgnoreCase(iid, name)) {
            throw new ApiException(HttpStatus.CONFLICT, "A test with this name already exists");
        }
        LabTest t = new LabTest();
        t.setInstitutionId(iid);
        applyTest(t, req);
        return LabDto.TestResponse.from(testRepository.save(t));
    }

    @Transactional
    public LabDto.TestResponse updateTest(Long id, LabDto.TestRequest req) {
        Long iid = tenantId(CurrentUser.get());
        LabTest t = findTest(id, iid);
        if (testRepository.existsByInstitutionIdAndNameIgnoreCaseAndIdNot(iid, req.name().trim(), id)) {
            throw new ApiException(HttpStatus.CONFLICT, "A test with this name already exists");
        }
        applyTest(t, req);
        return LabDto.TestResponse.from(testRepository.save(t));
    }

    @Transactional
    public LabDto.TestResponse setTestActive(Long id, boolean active) {
        LabTest t = findTest(id, tenantId(CurrentUser.get()));
        t.setActive(active);
        return LabDto.TestResponse.from(testRepository.save(t));
    }

    @Transactional
    public Map<String, Integer> seedDefaults() {
        Long iid = tenantId(CurrentUser.get());
        int added = 0;
        for (Seed s : DEFAULT_TESTS) {
            if (testRepository.existsByInstitutionIdAndNameIgnoreCase(iid, s.name())) continue;
            LabTest t = new LabTest();
            t.setInstitutionId(iid);
            t.setName(s.name());
            t.setCode(s.code());
            t.setResultType(s.type());
            t.setUnit(s.unit());
            t.setRefLow(s.low() == null ? null : new BigDecimal(s.low()));
            t.setRefHigh(s.high() == null ? null : new BigDecimal(s.high()));
            t.setReferenceText(s.text());
            t.setPrice(BigDecimal.ZERO);
            testRepository.save(t);
            added++;
        }
        return Map.of("added", added);
    }

    // ================================================================ orders: queries

    @Transactional(readOnly = true)
    public PageResponse<LabDto.OrderResponse> list(Long encounterId, Long patientId, LabOrderStatus status,
                                                   boolean pending, int page, int size) {
        AuthPrincipal p = CurrentUser.get();
        Long iid = tenantId(p);
        // A doctor without a patient/consultation filter sees only the tests they ordered
        Long orderedByFilter = (p.role() == Role.DOCTOR && encounterId == null && patientId == null)
                ? p.userId() : null;

        Specification<LabOrder> spec = (root, query, cb) -> {
            List<Predicate> ps = new ArrayList<>();
            ps.add(cb.equal(root.get("institutionId"), iid));
            if (encounterId != null) ps.add(cb.equal(root.get("encounterId"), encounterId));
            if (patientId != null) ps.add(cb.equal(root.get("patientId"), patientId));
            if (status != null) ps.add(cb.equal(root.get("status"), status));
            if (pending) ps.add(root.get("status").in(PENDING));
            if (orderedByFilter != null) ps.add(cb.equal(root.get("orderedBy"), orderedByFilter));
            return cb.and(ps.toArray(new Predicate[0]));
        };

        // Worklist: urgent first, then oldest first. With a patient/consultation filter: newest first.
        Sort sort = (encounterId != null || patientId != null)
                ? Sort.by(Sort.Direction.DESC, "orderedAt").and(Sort.by(Sort.Direction.DESC, "id"))
                : Sort.by(Sort.Direction.DESC, "priority").and(Sort.by(Sort.Direction.ASC, "orderedAt"));

        Page<LabOrder> result = orderRepository.findAll(spec, PageRequest.of(page, size, sort));
        return new PageResponse<>(toResponses(result.getContent()), result.getNumber(), result.getSize(),
                result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public LabDto.OrderResponse get(Long id) {
        return toResponses(List.of(findOrder(id, tenantId(CurrentUser.get())))).get(0);
    }

    // ================================================================ orders: commands

    @Transactional
    public List<LabDto.OrderResponse> createOrders(LabDto.OrderRequest req) {
        AuthPrincipal p = CurrentUser.get();
        Long iid = tenantId(p);

        Encounter enc = encounterRepository.findByIdAndInstitutionId(req.encounterId(), iid)
                .orElseThrow(() -> new ResourceNotFoundException("Consultation", req.encounterId()));
        if (enc.getStatus() != EncounterStatus.OPEN) {
            throw new ApiException(HttpStatus.CONFLICT, "Tests can only be ordered during an open consultation");
        }
        if (!enc.getDoctorId().equals(p.userId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the assigned doctor can order tests");
        }

        Set<Long> ids = new LinkedHashSet<>(req.testIds());
        Map<Long, LabTest> tests = testRepository.findAllById(ids).stream()
                .filter(t -> iid.equals(t.getInstitutionId()) && t.isActive())
                .collect(Collectors.toMap(LabTest::getId, Function.identity()));
        if (tests.size() != ids.size()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "One or more selected tests are not available");
        }

        LabPriority priority = req.priority() == null ? LabPriority.ROUTINE : req.priority();
        LocalDateTime now = LocalDateTime.now(CLINIC_ZONE).withNano(0);
        List<LabOrder> orders = new ArrayList<>();
        for (Long testId : ids) {
            LabTest t = tests.get(testId);
            if (orderRepository.existsByEncounterIdAndTestIdAndStatusIn(enc.getId(), testId, PENDING)) {
                throw new ApiException(HttpStatus.CONFLICT, t.getName() + " is already ordered for this consultation");
            }
            LabOrder o = new LabOrder();
            o.setInstitutionId(iid);
            o.setEncounterId(enc.getId());
            o.setPatientId(enc.getPatientId());
            o.setTestId(t.getId());
            o.setTestName(t.getName());
            o.setPrice(t.getPrice());
            o.setPriority(priority);
            o.setStatus(ORDERED);
            o.setClinicalNote(blankToNull(req.clinicalNote()));
            o.setOrderedBy(p.userId());
            o.setOrderedAt(now);
            orders.add(o);
        }
        try {
            return toResponses(orderRepository.saveAllAndFlush(orders));
        } catch (DataIntegrityViolationException ex) {
            throw new ApiException(HttpStatus.CONFLICT, "One of these tests was just ordered for this consultation");
        }
    }

    @Transactional
    public LabDto.OrderResponse collect(Long id) {
        AuthPrincipal p = CurrentUser.get();
        LabOrder o = findOrder(id, tenantId(p));
        if (o.getStatus() != ORDERED) {
            throw new ApiException(HttpStatus.CONFLICT, "The sample is already collected or the order is closed");
        }
        o.setStatus(SAMPLE_COLLECTED);
        o.setCollectedAt(LocalDateTime.now(CLINIC_ZONE).withNano(0));
        o.setCollectedBy(p.userId());
        return toResponses(List.of(orderRepository.save(o))).get(0);
    }

    @Transactional
    public LabDto.OrderResponse enterResult(Long id, LabDto.ResultRequest req) {
        AuthPrincipal p = CurrentUser.get();
        Long iid = tenantId(p);
        LabOrder o = findOrder(id, iid);
        if (!PENDING.contains(o.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "Results can only be entered for pending orders");
        }
        LabTest test = testRepository.findByIdAndInstitutionId(o.getTestId(), iid)
                .orElseThrow(() -> new ResourceNotFoundException("Test", o.getTestId()));

        String value = req.value().trim();
        ResultFlag flag;
        if (test.getResultType() == ResultType.NUMERIC) {
            BigDecimal number;
            try {
                number = new BigDecimal(value);
            } catch (NumberFormatException ex) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "This test needs a numeric result");
            }
            if (test.getRefLow() != null && number.compareTo(test.getRefLow()) < 0) flag = ResultFlag.LOW;
            else if (test.getRefHigh() != null && number.compareTo(test.getRefHigh()) > 0) flag = ResultFlag.HIGH;
            else if (test.getRefLow() != null || test.getRefHigh() != null) flag = ResultFlag.NORMAL;
            else flag = null;
        } else {
            flag = req.flag();
            if (flag != null && flag != ResultFlag.NORMAL && flag != ResultFlag.ABNORMAL) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Flag must be Normal or Abnormal for this test");
            }
        }

        LocalDateTime now = LocalDateTime.now(CLINIC_ZONE).withNano(0);
        LabResult r = new LabResult();
        r.setInstitutionId(iid);
        r.setLabOrderId(o.getId());
        r.setResultValue(value);
        r.setUnit(test.getUnit());
        r.setReferenceRange(LabDto.rangeText(test));
        r.setFlag(flag);
        r.setComments(blankToNull(req.comments()));
        r.setTechnicianId(p.userId());
        r.setResultedAt(now);
        try {
            resultRepository.saveAndFlush(r);
        } catch (DataIntegrityViolationException ex) {
            throw new ApiException(HttpStatus.CONFLICT, "A result was already entered for this order");
        }

        if (o.getCollectedAt() == null) {
            o.setCollectedAt(now);
            o.setCollectedBy(p.userId());
        }
        o.setStatus(COMPLETED);
        return toResponses(List.of(orderRepository.save(o))).get(0);
    }

    @Transactional
    public LabDto.OrderResponse cancel(Long id, String reason) {
        AuthPrincipal p = CurrentUser.get();
        LabOrder o = findOrder(id, tenantId(p));
        if (!PENDING.contains(o.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "Only pending orders can be cancelled");
        }
        boolean owner = p.role() == Role.DOCTOR && o.getOrderedBy().equals(p.userId());
        if (!owner && p.role() != Role.LAB_TECHNICIAN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You cannot cancel this order");
        }
        o.setStatus(CANCELLED);
        o.setCancelReason(blankToNull(reason));
        return toResponses(List.of(orderRepository.save(o))).get(0);
    }

    // ================================================================ helpers

    private LabTest findTest(Long id, Long iid) {
        return testRepository.findByIdAndInstitutionId(id, iid)
                .orElseThrow(() -> new ResourceNotFoundException("Test", id));
    }

    private LabOrder findOrder(Long id, Long iid) {
        return orderRepository.findByIdAndInstitutionId(id, iid)
                .orElseThrow(() -> new ResourceNotFoundException("Lab order", id));
    }

    private Long tenantId(AuthPrincipal p) {
        if (p.institutionId() == null) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This action requires an institution account");
        }
        return p.institutionId();
    }

    private void applyTest(LabTest t, LabDto.TestRequest r) {
        t.setName(r.name().trim());
        t.setCode(blankToNull(r.code()));
        t.setResultType(r.resultType());
        t.setPrice(r.price());
        if (r.resultType() == ResultType.NUMERIC) {
            if (r.refLow() != null && r.refHigh() != null && r.refLow().compareTo(r.refHigh()) > 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "Reference low cannot be higher than reference high");
            }
            t.setUnit(blankToNull(r.unit()));
            t.setRefLow(r.refLow());
            t.setRefHigh(r.refHigh());
            t.setReferenceText(null);
        } else {
            t.setUnit(null);
            t.setRefLow(null);
            t.setRefHigh(null);
            t.setReferenceText(blankToNull(r.referenceText()));
        }
    }

    private List<LabDto.OrderResponse> toResponses(List<LabOrder> orders) {
        if (orders.isEmpty()) return List.of();

        Map<Long, LabResult> results = resultRepository
                .findByLabOrderIdIn(orders.stream().map(LabOrder::getId).toList()).stream()
                .collect(Collectors.toMap(LabResult::getLabOrderId, Function.identity()));
        Map<Long, LabTest> tests = testRepository
                .findAllById(orders.stream().map(LabOrder::getTestId).collect(Collectors.toSet())).stream()
                .collect(Collectors.toMap(LabTest::getId, Function.identity()));
        Map<Long, Patient> patients = patientRepository
                .findAllById(orders.stream().map(LabOrder::getPatientId).collect(Collectors.toSet())).stream()
                .collect(Collectors.toMap(Patient::getId, Function.identity()));

        Set<Long> userIds = new HashSet<>();
        orders.forEach(o -> userIds.add(o.getOrderedBy()));
        results.values().forEach(r -> userIds.add(r.getTechnicianId()));
        Map<Long, AppUser> users = userRepository.findAllById(userIds).stream()
                .collect(Collectors.toMap(AppUser::getId, Function.identity()));

        return orders.stream().map(o -> {
            LabTest t = tests.get(o.getTestId());
            Patient pt = patients.get(o.getPatientId());
            LabResult r = results.get(o.getId());
            AppUser orderer = users.get(o.getOrderedBy());

            LabDto.ResultResponse rr = r == null ? null : new LabDto.ResultResponse(
                    r.getResultValue(), r.getUnit(), r.getReferenceRange(), r.getFlag(), r.getComments(),
                    users.containsKey(r.getTechnicianId()) ? users.get(r.getTechnicianId()).getFullName() : null,
                    r.getResultedAt());

            // Completed orders show the snapshot taken at result time, pending ones the current catalog values
            String unit = r != null ? r.getUnit() : (t == null ? null : t.getUnit());
            String range = r != null ? r.getReferenceRange() : (t == null ? null : LabDto.rangeText(t));

            return new LabDto.OrderResponse(
                    o.getId(), o.getEncounterId(), o.getPatientId(),
                    pt == null ? null : pt.getFirstName() + " " + pt.getLastName(),
                    pt == null ? null : pt.getMrn(),
                    o.getTestId(), o.getTestName(), t == null ? null : t.getResultType(), unit, range,
                    o.getPriority(), o.getStatus(), o.getClinicalNote(), o.getCancelReason(),
                    o.getOrderedBy(), orderer == null ? null : orderer.getFullName(),
                    o.getOrderedAt(), o.getCollectedAt(), rr);
        }).toList();
    }

    private String blankToNull(String s) {
        return (s == null || s.isBlank()) ? null : s.trim();
    }
}