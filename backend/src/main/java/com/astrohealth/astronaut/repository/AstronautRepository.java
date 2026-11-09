package com.astrohealth.astronaut.repository;

import com.astrohealth.astronaut.entity.Astronaut;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AstronautRepository extends JpaRepository<Astronaut, Long> {
}