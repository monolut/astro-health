package com.astrohealth.ai.longitudinal.entity;

import com.astrohealth.astronaut.entity.Astronaut;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "ai_daily_summaries", uniqueConstraints = @UniqueConstraint(name = "uk_ai_daily_astronaut_date", columnNames = {"astronaut_id", "mission_date"}), indexes = @Index(name = "idx_ai_daily_date", columnList = "mission_date"))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class DailyHealthSummary {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "astronaut_id", nullable = false) private Astronaut astronaut;
    @Column(name = "mission_date", nullable = false) private LocalDate missionDate;
    @Column(name = "observed_status", nullable = false, length = 40) private String observedStatus;
    @Column(name = "summary_text", nullable = false, length = 5000) private String summaryText;
    @Column(name = "evidence_json", nullable = false, columnDefinition = "text") private String evidenceJson;
    @Column(name = "rule_version", nullable = false, length = 40) private String ruleVersion;
    @Column(name = "generated_at", nullable = false) private Instant generatedAt;
    @PrePersist @PreUpdate void onSave() { generatedAt = Instant.now(); }
}
