
package com.astrohealth.alerts.repository;

import com.astrohealth.alerts.entity.MedicalAlert;
import com.astrohealth.alerts.enums.AlertStatus;
import com.astrohealth.auth.entity.UserRole;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface MedicalAlertRepository
        extends JpaRepository<MedicalAlert, Long> {

    boolean existsByHealthMetric_Id(Long healthMetricId);

    boolean existsByHealthMetric_IdAndSeverityAndStatusIn(
            Long healthMetricId,
            com.astrohealth.alerts.enums.AlertSeverity severity,
            List<AlertStatus> statuses
    );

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
