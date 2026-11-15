package com.astrohealth.metrics.entity;

import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.metrics.enums.MetricSource;
import com.astrohealth.metrics.enums.MetricType;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(
        name = "health_metrics",
        indexes = {
                @Index(
                        name = "idx_metric_astronaut_time",
                        columnList = "astronaut_id, measured_at"
                ),
                @Index(
                        name = "idx_metric_type",
                        columnList = "metric_type"
                ),
                @Index(
                        name = "idx_metric_checkin",
                        columnList = "check_in_id"
                )
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class HealthMetric {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "astronaut_id", nullable = false)
    private Astronaut astronaut;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "check_in_id")
    private HealthCheckIn checkIn;

    @Enumerated(EnumType.STRING)
    @Column(name = "metric_type", nullable = false, length = 50)
    private MetricType metricType;

    @Column(nullable = false, precision = 32, scale = 24)
    private BigDecimal value;

    @Column(nullable = false, length = 30)
    private String unit;

    @Column(name = "measured_at", nullable = false)
    private Instant measuredAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private MetricSource source;

    @Column(name = "external_reference", length = 255)
    private String externalReference;

    @Column(name = "source_device", length = 200)
    private String sourceDevice;

    @Column(name = "dataset_id", length = 100)
    private String datasetId;

    @Column(name = "source_file_name", length = 255)
    private String sourceFileName;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = Instant.now();
    }
}
