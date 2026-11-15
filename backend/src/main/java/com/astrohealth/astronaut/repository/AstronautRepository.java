package com.astrohealth.astronaut.repository;

import com.astrohealth.astronaut.entity.Astronaut;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface AstronautRepository extends JpaRepository<Astronaut, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select astronaut from Astronaut astronaut where astronaut.id = :id")
    Optional<Astronaut> findByIdForUpdate(@Param("id") Long id);
}
