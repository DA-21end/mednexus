package com.mednexus.laboratory;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.Collection;
import java.util.Optional;

public interface LabOrderRepository extends JpaRepository<LabOrder, Long>, JpaSpecificationExecutor<LabOrder> {
    Optional<LabOrder> findByIdAndInstitutionId(Long id, Long institutionId);
    boolean existsByEncounterIdAndTestIdAndStatusIn(Long encounterId, Long testId, Collection<LabOrderStatus> statuses);
}