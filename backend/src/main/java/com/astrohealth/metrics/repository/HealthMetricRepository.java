
package com.astrohealth.metrics.repository;

import com.astrohealth.metrics.entity.HealthMetric;
import com.astrohealth.metrics.enums.MetricSource;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.time.Instant;
import java.util.List;

public interface HealthMetricRepository
        extends JpaRepository<HealthMetric, Long>,
        JpaSpecificationExecutor<HealthMetric> {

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
}
