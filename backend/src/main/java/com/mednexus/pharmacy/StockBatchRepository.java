package com.mednexus.pharmacy;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface StockBatchRepository extends JpaRepository<StockBatch, Long>, JpaSpecificationExecutor<StockBatch> {

    Optional<StockBatch> findByIdAndInstitutionId(Long id, Long institutionId);

    boolean existsByInstitutionIdAndMedicationIdAndBatchNoIgnoreCase(Long institutionId, Long medicationId, String batchNo);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select b from StockBatch b where b.id = :id and b.institutionId = :iid")
    Optional<StockBatch> findForUpdate(@Param("id") Long id, @Param("iid") Long institutionId);

    /** FEFO: usable batches of a medicine, earliest expiry first, locked against concurrent dispensing. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            select b from StockBatch b
            where b.institutionId = :iid and b.medicationId = :mid
              and b.quantityRemaining > 0 and b.expiryDate >= :today
            order by b.expiryDate asc, b.id asc
            """)
    List<StockBatch> lockUsableBatches(@Param("iid") Long institutionId, @Param("mid") Long medicationId,
                                       @Param("today") LocalDate today);

    /** Total usable (not expired) quantity per medicine. */
    @Query("""
            select b.medicationId, sum(b.quantityRemaining) from StockBatch b
            where b.institutionId = :iid and b.quantityRemaining > 0 and b.expiryDate >= :today
            group by b.medicationId
            """)
    List<Object[]> availableByMedication(@Param("iid") Long institutionId, @Param("today") LocalDate today);

    /** Batches that still hold stock and expire on or before the limit date (includes already expired). */
    @Query("""
            select b from StockBatch b
            where b.institutionId = :iid and b.quantityRemaining > 0 and b.expiryDate <= :limit
            order by b.expiryDate asc, b.id asc
            """)
    List<StockBatch> findExpiringUntil(@Param("iid") Long institutionId, @Param("limit") LocalDate limit);
}