package com.mednexus.clinical;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface VitalSignRepository extends JpaRepository<VitalSign, Long> {
    List<VitalSign> findByEncounterIdInOrderByCreatedAtDesc(Collection<Long> encounterIds);
}