package com.mednexus.pharmacy;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface MedicationRepository extends JpaRepository<Medication, Long> {

    Optional<Medication> findByIdAndInstitutionId(Long id, Long institutionId);

    List<Medication> findByInstitutionIdOrderByNameAsc(Long institutionId);

    List<Medication> findByInstitutionIdAndActiveTrueOrderByNameAsc(Long institutionId);

    @Query("""
            select count(m) > 0 from Medication m
            where m.institutionId = :iid and lower(m.name) = lower(:name)
              and lower(coalesce(m.strength, '')) = lower(:strength)
              and m.form = :form and m.id <> :excludeId
            """)
    boolean existsDuplicate(@Param("iid") Long institutionId, @Param("name") String name,
                            @Param("strength") String strength, @Param("form") MedicationForm form,
                            @Param("excludeId") Long excludeId);
}