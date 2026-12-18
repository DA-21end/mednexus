package com.mednexus.appointment;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface AppointmentRepository
        extends JpaRepository<Appointment, Long>, JpaSpecificationExecutor<Appointment> {

    Optional<Appointment> findByIdAndInstitutionId(Long id, Long institutionId);

    @Query("""
            select count(a) > 0 from Appointment a
            where a.institutionId = :iid and a.doctorId = :doctorId
              and a.status in :statuses
              and a.scheduledAt < :end and a.endAt > :start
              and a.id <> :excludeId
            """)
    boolean existsOverlapForDoctor(@Param("iid") Long institutionId, @Param("doctorId") Long doctorId,
                                   @Param("statuses") Collection<AppointmentStatus> statuses,
                                   @Param("start") LocalDateTime start, @Param("end") LocalDateTime end,
                                   @Param("excludeId") Long excludeId);

    @Query("""
            select count(a) > 0 from Appointment a
            where a.institutionId = :iid and a.patientId = :patientId
              and a.status in :statuses
              and a.scheduledAt < :end and a.endAt > :start
              and a.id <> :excludeId
            """)
    boolean existsOverlapForPatient(@Param("iid") Long institutionId, @Param("patientId") Long patientId,
                                    @Param("statuses") Collection<AppointmentStatus> statuses,
                                    @Param("start") LocalDateTime start, @Param("end") LocalDateTime end,
                                    @Param("excludeId") Long excludeId);

    @Query("""
            select a from Appointment a
            where a.institutionId = :iid and a.doctorId = :doctorId
              and a.status in :statuses
              and a.scheduledAt < :dayEnd and a.endAt > :dayStart
            order by a.scheduledAt
            """)
    List<Appointment> findBusy(@Param("iid") Long institutionId, @Param("doctorId") Long doctorId,
                               @Param("statuses") Collection<AppointmentStatus> statuses,
                               @Param("dayStart") LocalDateTime dayStart, @Param("dayEnd") LocalDateTime dayEnd);
}