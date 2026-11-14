
package com.astrohealth.alerts.repository;

import com.astrohealth.alerts.entity.MedicalAlert;
import com.astrohealth.alerts.enums.AlertStatus;
import com.astrohealth.auth.entity.UserRole;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import com.astrohealth.analytics.repository.AlertCountRow;
import com.astrohealth.analytics.repository.LatestAlertRow;

public interface MedicalAlertRepository
        extends JpaRepository<MedicalAlert, Long> {

    boolean existsByHealthMetric_Id(Long healthMetricId);

    List<MedicalAlert> findAllByAstronaut_IdOrderByCreatedAtDesc(Long astronautId);

    boolean existsByHealthMetric_IdAndSeverityAndStatusIn(
            Long healthMetricId,
            com.astrohealth.alerts.enums.AlertSeverity severity,
            List<AlertStatus> statuses
    );

    @Query("select a.astronaut.id as astronautId, a.status as status, count(a) as count from MedicalAlert a where a.astronaut.id in :astronautIds group by a.astronaut.id, a.status")
    List<AlertCountRow> countByAstronauts(@Param("astronautIds") List<Long> astronautIds);

    @Query("select a.astronaut.id as astronautId, max(a.createdAt) as latestAlertAt from MedicalAlert a where a.astronaut.id in :astronautIds group by a.astronaut.id")
    List<LatestAlertRow> latestByAstronauts(@Param("astronautIds") List<Long> astronautIds);

    List<MedicalAlert> findAllByAstronaut_IdAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
            Long astronautId, java.time.Instant from, java.time.Instant to,
            org.springframework.data.domain.Pageable pageable);
    long countByAstronaut_IdAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
            Long astronautId, java.time.Instant from, java.time.Instant to);

    boolean existsByHealthMetric_IdAndStatusIn(
            Long healthMetricId,
            List<AlertStatus> statuses
    );

    @Query("""
            SELECT alert
            FROM MedicalAlert alert
            WHERE (
                :status IS NULL
                OR alert.status = :status
            )
            AND EXISTS (
                SELECT crewMember.id
                FROM User crewMember
                WHERE crewMember.astronaut = alert.astronaut
                  AND crewMember.crewId = :crewId
                  AND crewMember.role = :astronautRole
            )
            ORDER BY alert.createdAt DESC
            """)
    List<MedicalAlert> findAllByCrewIdAndStatus(
            @Param("crewId") String crewId,
            @Param("status") AlertStatus status,
            @Param("astronautRole") UserRole astronautRole
    );

    @Query("""
            SELECT alert
            FROM MedicalAlert alert
            WHERE alert.id = :alertId
              AND EXISTS (
                  SELECT crewMember.id
                  FROM User crewMember
                  WHERE crewMember.astronaut = alert.astronaut
                    AND crewMember.crewId = :crewId
                    AND crewMember.role = :astronautRole
              )
            """)
    Optional<MedicalAlert> findByIdAndCrewId(
            @Param("alertId") Long alertId,
            @Param("crewId") String crewId,
            @Param("astronautRole") UserRole astronautRole
    );
}
