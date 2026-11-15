package com.astrohealth.crew;

import com.astrohealth.astronaut.entity.Astronaut;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity @Table(name="crew_tasks", indexes=@Index(name="idx_crew_task_crew", columnList="crew_id,status"))
@Getter @Setter @NoArgsConstructor @Builder @AllArgsConstructor
public class CrewTask {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Column(name="crew_id", nullable=false, length=100) private String crewId;
    @Column(nullable=false, length=180) private String title;
    @Column(length=1000) private String description;
    @Enumerated(EnumType.STRING) @Column(nullable=false, length=20) private CrewTaskPriority priority;
    @Column(name="required_qualification", length=100) private String requiredQualification;
    @Column(name="deadline_at") private Instant deadlineAt;
    @Column(name="reassignment_permitted",nullable=false) @Builder.Default private boolean reassignmentPermitted=true;
    @Column(name="postponement_permitted",nullable=false) @Builder.Default private boolean postponementPermitted=true;
    @Column(name="dependencies_json",nullable=false,length=1000) @Builder.Default private String dependenciesJson="[]";
    @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="assigned_astronaut_id") private Astronaut assignedAstronaut;
    @Column(name="estimated_hours", nullable=false) private int estimatedHours;
    @Column(nullable=false, length=20) private String status;
    @Version private long version;
    @Column(name="created_at", nullable=false, updatable=false) private Instant createdAt;
    @Column(name="updated_at", nullable=false) private Instant updatedAt;
    @PrePersist void create(){createdAt=updatedAt=Instant.now();}
    @PreUpdate void update(){updatedAt=Instant.now();}
}
