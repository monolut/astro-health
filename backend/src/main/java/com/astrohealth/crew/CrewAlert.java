package com.astrohealth.crew;

import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.auth.entity.User;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity @Table(name="crew_alerts",uniqueConstraints=@UniqueConstraint(name="uk_crew_alert_dedup_key",columnNames="dedup_key"),indexes=@Index(name="idx_crew_alert_crew_status",columnList="crew_id,status"))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class CrewAlert {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Column(name="crew_id",nullable=false,length=100) private String crewId;
    @Column(name="dedup_key",nullable=false,length=180) private String dedupKey;
    @Column(nullable=false,length=20) private String severity;
    @Column(nullable=false,length=180) private String title;
    @Column(nullable=false,length=1000) private String description;
    @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="astronaut_id") private Astronaut astronaut;
    @Enumerated(EnumType.STRING) @Column(nullable=false,length=20) private CrewAlertStatus status;
    @ManyToOne(fetch=FetchType.LAZY) @JoinColumn(name="acknowledged_by") private User acknowledgedBy;
    @Column(name="created_at",nullable=false,updatable=false) private Instant createdAt;
    @Column(name="updated_at",nullable=false) private Instant updatedAt;
    @Column(name="acknowledged_at") private Instant acknowledgedAt;
    @PrePersist void create(){createdAt=updatedAt=Instant.now();}
    @PreUpdate void update(){updatedAt=Instant.now();}
}
