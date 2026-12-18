package com.mednexus.user;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<AppUser, Long> {
    Optional<AppUser> findByUsername(String username);
    boolean existsByUsername(String username);
    boolean existsByRole(Role role);
    List<AppUser> findByInstitutionIdOrderByFullNameAsc(Long institutionId);
    List<AppUser> findByInstitutionIdAndRoleAndActiveTrueOrderByFullNameAsc(Long institutionId, Role role);
}