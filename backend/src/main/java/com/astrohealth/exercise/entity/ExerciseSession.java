package com.astrohealth.exercise.entity;

import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.exercise.enums.ExerciseIntensity;
import com.astrohealth.exercise.enums.ExerciseType;
import com.astrohealth.metrics.enums.MetricSource;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "exercise_sessions", indexes = {
        @Index(name = "idx_exercise_astronaut_started", columnList = "astronaut_id, started_at")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ExerciseSession {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "astronaut_id", nullable = false)
    private Astronaut astronaut;

    @Enumerated(EnumType.STRING)
    @Column(name = "exercise_type", nullable = false, length = 30)
    private ExerciseType exerciseType;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(name = "started_at", nullable = false)
    private Instant startedAt;

    @Column(name = "duration_minutes", nullable = false)
    private Integer durationMinutes;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private ExerciseIntensity intensity;

    @Column(name = "average_heart_rate")
    private Integer averageHeartRate;

    @Column(name = "maximum_heart_rate")
    private Integer maximumHeartRate;

    @Column(name = "distance_km", precision = 8, scale = 3)
    private BigDecimal distanceKm;

    @Column(name = "speed_kph", precision = 7, scale = 2)
    private BigDecimal speedKph;

    @Column(name = "workload_watts")
    private Integer workloadWatts;

    @Column(name = "resistance_load_kg", precision = 8, scale = 2)
    private BigDecimal resistanceLoadKg;

    @Column(name = "set_count")
    private Integer setCount;

    @Column(name = "repetition_count")
    private Integer repetitionCount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private MetricSource source;

    @Column(length = 1000)
    private String notes;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = Instant.now();
    }
}
