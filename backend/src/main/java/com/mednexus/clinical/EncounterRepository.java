package com.mednexus.clinical;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.Optional;

public interface EncounterRepository extends JpaRepository<Encounter, Long>, JpaSpecificationExecutor<Encounter> {

    Optional<Encounter> findByIdAndInstitutionId(Long id, Long institutionId);

    Optional<Encounter> findByAppointmentIdAndInstitutionId(Long appointmentId, Long institutionId);

    /** An already open walk-in consultation of the same patient and doctor (prevents duplicates). */
    Optional<Encounter> findFirstByInstitutionIdAndPatientIdAndDoctorIdAndStatusAndAppointmentIdIsNull(
            Long institutionId, Long patientId, Long doctorId, EncounterStatus status);
}