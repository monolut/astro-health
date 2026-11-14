package com.astrohealth.ai.longitudinal.entity;

import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.auth.entity.User;
import com.astrohealth.chat.entity.ChatMessage;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "ai_care_instructions", indexes = @Index(name = "idx_ai_instruction_astronaut_status", columnList = "astronaut_id, status"))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class CareInstruction {
    public enum Status { PENDING_CONFIRMATION, ACTIVE, COMPLETED, OVERDUE, CANCELLED, REQUIRES_CLARIFICATION }
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "astronaut_id", nullable = false) private Astronaut astronaut;
    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "doctor_id", nullable = false) private User doctor;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "source_message_id") private ChatMessage sourceMessage;
    @Column(name = "instruction_text", nullable = false, length = 1500) private String instructionText;
    @Column(name = "frequency_text", length = 300) private String frequencyText;
    @Column(name = "start_date") private LocalDate startDate;
    @Column(name = "end_date") private LocalDate endDate;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 30) @Builder.Default private Status status = Status.PENDING_CONFIRMATION;
    @Column(name = "created_at", nullable = false, updatable = false) private Instant createdAt;
    @Column(name = "confirmed_at") private Instant confirmedAt;
    @PrePersist void onCreate() { createdAt = Instant.now(); }
}
