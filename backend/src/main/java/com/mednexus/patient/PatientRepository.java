package com.mednexus.patient;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Optional;

public interface PatientRepository extends JpaRepository<Patient, Long> {

    Optional<Patient> findByIdAndInstitutionId(Long id, Long institutionId);

    @Query("""
            select p from Patient p
            where p.institutionId = :institutionId
              and (:includeInactive = true or p.active = true)
              and ( lower(p.mrn) like :q
                 or lower(p.firstName) like :q
                 or lower(p.lastName) like :q
                 or lower(concat(p.firstName, ' ', p.lastName)) like :q
                 or p.phone like :q )
            """)
    Page<Patient> search(@Param("institutionId") Long institutionId,
                         @Param("q") String q,
                         @Param("includeInactive") boolean includeInactive,
                         Pageable pageable);

    boolean existsByInstitutionIdAndPhoneAndDateOfBirthAndFirstNameIgnoreCaseAndLastNameIgnoreCase(
            Long institutionId, String phone, LocalDate dateOfBirth, String firstName, String lastName);

    boolean existsByInstitutionIdAndPhoneAndDateOfBirthAndFirstNameIgnoreCaseAndLastNameIgnoreCaseAndIdNot(
            Long institutionId, String phone, LocalDate dateOfBirth, String firstName, String lastName, Long id);

    /** Atomically increments and returns the next MRN number of an institution (safe for concurrent requests). */
    @Query(value = """
            INSERT INTO mrn_counter (institution_id, last_number) VALUES (:institutionId, 1)
            ON CONFLICT (institution_id) DO UPDATE SET last_number = mrn_counter.last_number + 1
            RETURNING last_number
            """, nativeQuery = true)
    Long nextMrnNumber(@Param("institutionId") Long institutionId);
}