package com.mednexus.laboratory;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface LabResultRepository extends JpaRepository<LabResult, Long> {
    List<LabResult> findByLabOrderIdIn(Collection<Long> orderIds);
}