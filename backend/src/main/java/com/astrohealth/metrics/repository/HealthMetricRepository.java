package com.astrohealth.metrics.repository;

import com.astrohealth.metrics.entity.HealthMetric;
import com.astrohealth.metrics.enums.MetricSource;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface HealthMetricRepository
        extends JpaRepository<HealthMetric, Long>,
        JpaSpecificationExecutor<HealthMetric> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select metric from HealthMetric metric where metric.id = :id")
    Optional<HealthMetric> findByIdForUpdate(@Param("id") Long id);

    List<HealthMetric> findAllByAstronautIdOrderByMeasuredAtDesc(
            Long astronautId
    );

    List<HealthMetric> findAllByCheckInIdOrderByMeasuredAtDesc(
            Long checkInId
    );

    List<HealthMetric>
    findAllByAstronautIdAndCheckInIsNullAndSourceOrderByMeasuredAtDesc(
            Long astronautId,
            MetricSource source
    );

    List<HealthMetric>
    findAllByAstronautIdAndCheckInIsNullAndSourceAndMeasuredAtBetweenOrderByMeasuredAtDesc(
            Long astronautId,
            MetricSource source,
            Instant from,
            Instant to
    );

    Optional<HealthMetric> findByIdAndAstronautId(Long id, Long astronautId);

}