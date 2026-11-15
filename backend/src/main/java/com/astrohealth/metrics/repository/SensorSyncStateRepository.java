package com.astrohealth.metrics.repository;

import com.astrohealth.metrics.entity.SensorSyncState;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface SensorSyncStateRepository extends JpaRepository<SensorSyncState, Long> {
    Optional<SensorSyncState> findByAstronaut_Id(Long astronautId);
}
