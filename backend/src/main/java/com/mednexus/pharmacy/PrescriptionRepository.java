package com.mednexus.pharmacy;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface PrescriptionRepository extends JpaRepository<Prescription, Long>, JpaSpecificationExecutor<Prescription> {

    Optional<Prescription> findByIdAndInstitutionId(Long id, Long institutionId);

    /** Locks the prescription row so two pharmacists cannot dispense it at the same time. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Prescription p where p.id = :id and p.institutionId = :iid")
    Optional<Prescription> findForUpdate(@Param("id") Long id, @Param("iid") Long institutionId);
}