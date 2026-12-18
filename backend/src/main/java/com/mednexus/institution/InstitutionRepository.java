package com.mednexus.institution;

import org.springframework.data.jpa.repository.JpaRepository;

public interface InstitutionRepository extends JpaRepository<Institution, Long> {
    boolean existsByLicenseNo(String licenseNo);
    boolean existsByLicenseNoAndIdNot(String licenseNo, Long id);
}