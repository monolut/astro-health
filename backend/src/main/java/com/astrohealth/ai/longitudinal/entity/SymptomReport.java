package com.astrohealth.ai.longitudinal.entity;

import com.astrohealth.astronaut.entity.Astronaut;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity
@Table(name = "ai_symptom_reports", indexes = {
        @Index(name = "idx_ai_symptom_astronaut_time", columnList = "astronaut_id, reported_at"),
        @Index(name = "idx_ai_symptom_astronaut_key_time", columnList = "astronaut_id, symptom_key, reported_at")
})
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class SymptomReport {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "astronaut_id", nullable = false) private Astronaut astronaut;
    @Column(name = "symptom_key", nullable = false, length = 80) private String symptomKey;
    @Column(name = "original_description", nullable = false, length = 2000) private String originalDescription;
    @Column(name = "duration_description", length = 200) private String durationDescription;
    @Column(name = "severity_0_10") private Integer severity;
    @Column(name = "reported_at", nullable = false) private Instant reportedAt;
    @Column(name = "created_at", nullable = false, updatable = false) private Instant createdAt;
    @PrePersist void onCreate() { if (reportedAt == null) reportedAt = Instant.now(); createdAt = Instant.now(); }
}
