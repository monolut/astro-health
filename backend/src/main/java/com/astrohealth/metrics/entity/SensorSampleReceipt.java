package com.astrohealth.metrics.entity;

import com.astrohealth.astronaut.entity.Astronaut;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "health_metric_sensor_samples", uniqueConstraints = {
        @UniqueConstraint(name = "uk_sensor_sample_astronaut_reference",
                columnNames = {"astronaut_id", "external_sample_id"}),
        @UniqueConstraint(name = "uk_sensor_sample_metric", columnNames = "health_metric_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SensorSampleReceipt {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "astronaut_id", nullable = false)
    private Astronaut astronaut;

    @Column(name = "external_sample_id", nullable = false, length = 255)
    private String externalSampleId;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "health_metric_id", nullable = false)
    private HealthMetric healthMetric;

    @Column(name = "synced_at", nullable = false, updatable = false)
    private Instant syncedAt;

    @PrePersist
    protected void onCreate() {
        syncedAt = Instant.now();
    }
}
