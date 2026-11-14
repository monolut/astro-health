package com.astrohealth.exercise.entity;

import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.metrics.enums.MetricSource;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity
@Table(name = "exercise_sessions", indexes = @Index(name = "idx_exercise_astronaut_time", columnList = "astronaut_id, started_at"))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class ExerciseSession {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "astronaut_id", nullable = false)
    private Astronaut astronaut;
    @Column(name = "exercise_type", nullable = false, length = 80)
    private String exerciseType;
    @Column(name = "duration_minutes", nullable = false)
    private Integer durationMinutes;
    @Column(nullable = false)
    private Integer intensity;
    @Column(name = "recovery_score")
    private Integer recoveryScore;
    @Column(name = "started_at", nullable = false)
    private Instant startedAt;
    @Column(length = 1000)
    private String notes;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 30)
    private MetricSource source;
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
    @PrePersist protected void onCreate() { if (createdAt == null) createdAt = Instant.now(); }
}
