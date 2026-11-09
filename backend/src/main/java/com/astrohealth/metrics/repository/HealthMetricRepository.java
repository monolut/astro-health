package com.astrohealth.metrics.repository;

import com.astrohealth.metrics.entity.HealthMetric;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;

public interface HealthMetricRepository
        extends JpaRepository<HealthMetric, Long> {

    List<HealthMetric> findAllByAstronautIdOrderByMeasuredAtDesc(
            Long astronautId
    );

    List<HealthMetric> findAllByCheckInIdOrderByMeasuredAtDesc(
            Long checkInId
    );

    List<HealthMetric> findAllByAstronautIdAndCheckInIsNullOrderByMeasuredAtDesc(
            Long astronautId
    );

    List<HealthMetric>
    findAllByAstronautIdAndCheckInIsNullAndMeasuredAtBetweenOrderByMeasuredAtDesc(
            Long astronautId,
            Instant from,
            Instant to
    );
}