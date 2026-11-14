package com.astrohealth.metrics.repository;

import com.astrohealth.metrics.entity.HealthCheckIn;
import com.astrohealth.metrics.enums.CheckInType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import com.astrohealth.analytics.repository.LatestCheckInRow;

public interface HealthCheckInRepository extends
        JpaRepository<HealthCheckIn, Long>,
        JpaSpecificationExecutor<HealthCheckIn> {

    List<HealthCheckIn> findAllByAstronaut_IdOrderBySubmittedAtDesc(Long astronautId);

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

    Page<HealthCheckIn> findAllByAstronaut_IdAndCheckInDateGreaterThanEqualAndCheckInDateLessThan(
            Long astronautId, LocalDate from, LocalDate to, Pageable pageable);
    long countByAstronaut_IdAndCheckInDateGreaterThanEqualAndCheckInDateLessThan(
            Long astronautId, LocalDate from, LocalDate to);
    Page<HealthCheckIn> findAllByAstronaut_IdAndTypeAndCheckInDateGreaterThanEqualAndCheckInDateLessThan(
            Long astronautId, CheckInType type, LocalDate from, LocalDate to, Pageable pageable);
    long countByAstronaut_IdAndTypeAndCheckInDateGreaterThanEqualAndCheckInDateLessThan(
            Long astronautId, CheckInType type, LocalDate from, LocalDate to);
    List<HealthCheckIn> findAllByAstronaut_IdAndCheckInDateBetween(Long astronautId, LocalDate from, LocalDate to);

    @Query(value = "select distinct on (astronaut_id) astronaut_id as \"astronautId\", id as \"checkInId\", check_in_type as type, check_in_date as \"checkInDate\", submitted_at as \"submittedAt\" from health_check_ins where astronaut_id in (:astronautIds) order by astronaut_id, submitted_at desc, id desc", nativeQuery = true)
    List<LatestCheckInRow> latestForAstronauts(@Param("astronautIds") List<Long> astronautIds);
}
