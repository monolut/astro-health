package com.astrohealth.metrics.repository;

import com.astrohealth.metrics.entity.HealthCheckIn;
import com.astrohealth.metrics.enums.CheckInType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface HealthCheckInRepository extends
        JpaRepository<HealthCheckIn, Long>,
        JpaSpecificationExecutor<HealthCheckIn> {

    boolean existsByAstronautIdAndCheckInDateAndType(
            Long astronautId,
            LocalDate checkInDate,
            CheckInType type
    );

    Optional<HealthCheckIn> findByAstronautIdAndCheckInDateAndType(
            Long astronautId,
            LocalDate checkInDate,
            CheckInType type
    );

    @EntityGraph(attributePaths = "metrics")
    List<HealthCheckIn> findAllByAstronautIdAndCheckInDateOrderByTypeAsc(
            Long astronautId,
            LocalDate checkInDate
    );
}