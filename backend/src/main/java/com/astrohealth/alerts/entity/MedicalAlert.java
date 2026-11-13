package com.astrohealth.alerts.entity;

import com.astrohealth.alerts.enums.AlertSeverity;
import com.astrohealth.alerts.enums.AlertStatus;
import com.astrohealth.alerts.enums.AlertType;
import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.metrics.entity.HealthMetric;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(
        name = "medical_alerts",
        indexes = {
                @Index(
                        name = "idx_alert_astronaut",
                        columnList = "astronaut_id"
                ),
                @Index(
                        name = "idx_alert_status",
                        columnList = "status"
                ),
                @Index(
                        name = "idx_alert_created_at",
                        columnList = "created_at"
                )
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MedicalAlert {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "astronaut_id", nullable = false)
    private Astronaut astronaut;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(
            name = "health_metric_id",
            nullable = false,
            unique = true
    )
    private HealthMetric healthMetric;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 50)
    private AlertType type;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private AlertSeverity severity;

    @Column(nullable = false, length = 150)
    private String title;

    @Column(nullable = false, length = 1000)
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private AlertStatus status = AlertStatus.ACTIVE;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "acknowledged_at")
    private Instant acknowledgedAt;

    @Column(name = "resolved_at")
    private Instant resolvedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = Instant.now();
    }
}