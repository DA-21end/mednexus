package com.mednexus.pharmacy;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface PrescriptionItemRepository extends JpaRepository<PrescriptionItem, Long> {
    List<PrescriptionItem> findByPrescriptionIdOrderByIdAsc(Long prescriptionId);
    List<PrescriptionItem> findByPrescriptionIdInOrderByIdAsc(Collection<Long> prescriptionIds);
}