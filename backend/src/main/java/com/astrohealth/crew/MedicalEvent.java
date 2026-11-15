package com.astrohealth.crew;

import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.auth.entity.User;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity @Table(name="crew_medical_events", indexes=@Index(name="idx_crew_event_astronaut_status", columnList="astronaut_id,status"))
@Getter @Setter @NoArgsConstructor @Builder @AllArgsConstructor
public class MedicalEvent {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch=FetchType.LAZY, optional=false) @JoinColumn(name="astronaut_id", nullable=false) private Astronaut astronaut;
    @Enumerated(EnumType.STRING) @Column(nullable=false, length=30) private MedicalEventReason reason;
    @Column(nullable=false, length=20) private String severity;
    @Column(name="starts_at", nullable=false) private Instant startsAt;
    @Column(name="expected_recovery_at") private Instant expectedRecoveryAt;
    @Column(name="operational_restrictions", length=1000) private String operationalRestrictions;
    @Column(name="medical_notes", length=2000) private String medicalNotes;
    @Enumerated(EnumType.STRING) @Column(nullable=false, length=20) private MedicalEventStatus status;
    @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="responsible_doctor_id") private User responsibleDoctor;
    @Column(name="created_at", nullable=false, updatable=false) private Instant createdAt;
    @Column(name="updated_at", nullable=false) private Instant updatedAt;
    @PrePersist void create(){createdAt=updatedAt=Instant.now();}
    @PreUpdate void update(){updatedAt=Instant.now();}
}
