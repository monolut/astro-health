package com.astrohealth.ai.longitudinal.entity;

import com.astrohealth.astronaut.entity.Astronaut;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity
@Table(name = "ai_assistant_messages", indexes = @Index(name = "idx_ai_message_astronaut_time", columnList = "astronaut_id, created_at"))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class AIAssistantMessage {
    public enum Speaker { ASTRONAUT, ASSISTANT }
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "astronaut_id", nullable = false) private Astronaut astronaut;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20) private Speaker speaker;
    @Column(nullable = false, length = 5000) private String content;
    @Column(name = "model_version", length = 100) private String modelVersion;
    @Column(name = "created_at", nullable = false, updatable = false) private Instant createdAt;
    @PrePersist void onCreate() { createdAt = Instant.now(); }
}
