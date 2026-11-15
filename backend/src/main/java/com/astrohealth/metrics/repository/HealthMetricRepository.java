package com.astrohealth.metrics.repository;

import com.astrohealth.metrics.entity.HealthMetric;
import com.astrohealth.metrics.enums.MetricSource;
import com.astrohealth.metrics.enums.MetricType;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Collection;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import com.astrohealth.analytics.repository.MetricAggregate;
import com.astrohealth.analytics.repository.LatestMetricRow;
import com.astrohealth.analytics.repository.RecentMetricRow;

public interface HealthMetricRepository
        extends JpaRepository<HealthMetric, Long>,
        JpaSpecificationExecutor<HealthMetric> {

    boolean existsBySource(MetricSource source);

    @Query(value = "select distinct on (metric_type) * from health_metrics where astronaut_id = :astronautId order by metric_type, measured_at desc, id desc", nativeQuery = true)
    List<HealthMetric> latestByMetricType(@Param("astronautId") Long astronautId);

    @Query(value = "select distinct on (metric_type) * from health_metrics where astronaut_id = :astronautId and source = 'SENSOR' and check_in_id is null order by metric_type, measured_at desc, id desc", nativeQuery = true)
    List<HealthMetric> latestSensorByMetricType(@Param("astronautId") Long astronautId);

    Optional<HealthMetric> findFirstByAstronaut_IdAndSourceAndExternalReference(
            Long astronautId, MetricSource source, String externalReference);

    List<HealthMetric> findAllByAstronaut_IdAndMeasuredAtGreaterThanEqualOrderByMeasuredAtAscIdAsc(
            Long astronautId, Instant from);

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

    @Query("select m.metricType as metricType, m.unit as unit, count(m) as measurementCount, avg(m.value) as averageValue, min(m.value) as minimumValue, max(m.value) as maximumValue from HealthMetric m where m.astronaut.id = :astronautId and m.measuredAt >= :from and m.measuredAt < :to and (:metricType is null or m.metricType = :metricType) group by m.metricType, m.unit")
    List<MetricAggregate> aggregateByPeriod(@Param("astronautId") Long astronautId,
            @Param("from") Instant from, @Param("to") Instant to,
            @Param("metricType") MetricType metricType);

    Optional<HealthMetric> findFirstByAstronaut_IdAndMetricTypeAndUnitAndMeasuredAtGreaterThanEqualAndMeasuredAtLessThanOrderByMeasuredAtAscIdAsc(
            Long astronautId, MetricType metricType, String unit, Instant from, Instant to);
    Optional<HealthMetric> findFirstByAstronaut_IdAndMetricTypeAndUnitAndMeasuredAtGreaterThanEqualAndMeasuredAtLessThanOrderByMeasuredAtDescIdDesc(
            Long astronautId, MetricType metricType, String unit, Instant from, Instant to);

    @Query("select m from HealthMetric m where m.astronaut.id = :astronautId and m.measuredAt >= :from and m.measuredAt < :to and (:metricType is null or m.metricType = :metricType)")
    Page<HealthMetric> findHistory(@Param("astronautId") Long astronautId,
            @Param("from") Instant from, @Param("to") Instant to,
            @Param("metricType") MetricType metricType, Pageable pageable);
    Page<HealthMetric> findAllByAstronaut_IdAndCheckInIsNullAndSourceAndMeasuredAtGreaterThanEqualAndMeasuredAtLessThan(
            Long astronautId, MetricSource source, Instant from, Instant to, Pageable pageable);
    long countByAstronaut_IdAndCheckInIsNullAndSourceAndMeasuredAtGreaterThanEqualAndMeasuredAtLessThan(
            Long astronautId, MetricSource source, Instant from, Instant to);
    List<HealthMetric> findAllByCheckIn_IdIn(Collection<Long> checkInIds);

    @Query(value = "select distinct on (astronaut_id) astronaut_id as \"astronautId\", id as \"metricId\", metric_type as \"metricType\", value, unit, measured_at as \"measuredAt\", source from health_metrics where astronaut_id in (:astronautIds) order by astronaut_id, measured_at desc, id desc", nativeQuery = true)
    List<LatestMetricRow> latestForAstronauts(@Param("astronautIds") List<Long> astronautIds);

    @Query("select m.astronaut.id as astronautId, m.metricType as metricType, m.unit as unit, count(m) as measurementCount, avg(m.value) as averageValue, min(m.value) as minimumValue, max(m.value) as maximumValue from HealthMetric m where m.astronaut.id in :astronautIds group by m.astronaut.id, m.metricType, m.unit")
    List<MetricAggregate> aggregateForAstronauts(@Param("astronautIds") List<Long> astronautIds);

    @Query(value = "select id, metric_type as \"metricType\", value, unit, measured_at as \"measuredAt\" from (select id, metric_type, value, unit, measured_at, row_number() over (partition by metric_type, unit order by measured_at desc, id desc) as rank_in_group from health_metrics where astronaut_id = :astronautId and measured_at >= :from and measured_at < :to) recent where rank_in_group <= 3", nativeQuery = true)
    List<RecentMetricRow> recentThreePerMetric(@Param("astronautId") Long astronautId,
            @Param("from") Instant from, @Param("to") Instant to);

}
