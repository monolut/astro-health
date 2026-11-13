
package com.astrohealth.auth.repository;

import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    @EntityGraph(attributePaths = "astronaut")
    Optional<User> findWithAstronautById(UUID id);

    @EntityGraph(attributePaths = "astronaut")
    Optional<User> findWithAstronautByEmail(String email);

    boolean existsByAstronaut_IdAndCrewId(
            Long astronautId,
            String crewId
    );

    Optional<User> findByAstronaut_IdAndRole(Long astronautId, UserRole role);

    @EntityGraph(attributePaths = "astronaut")
    List<User> findAllByCrewIdAndRoleAndAstronautIsNotNull(
            String crewId,
            UserRole role
    );
}
