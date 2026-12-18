package com.mednexus.laboratory;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LabTestRepository extends JpaRepository<LabTest, Long> {
    Optional<LabTest> findByIdAndInstitutionId(Long id, Long institutionId);
    List<LabTest> findByInstitutionIdOrderByNameAsc(Long institutionId);
    List<LabTest> findByInstitutionIdAndActiveTrueOrderByNameAsc(Long institutionId);
    boolean existsByInstitutionIdAndNameIgnoreCase(Long institutionId, String name);
    boolean existsByInstitutionIdAndNameIgnoreCaseAndIdNot(Long institutionId, String name, Long id);
}