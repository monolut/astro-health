package com.astrohealth.crew;

import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.auth.entity.User;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity @Table(name="crew_qualifications", indexes=@Index(name="idx_crew_qualification_astronaut",columnList="astronaut_id,qualification"))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class AstronautQualification {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="astronaut_id",nullable=false) private Astronaut astronaut;
    @Column(nullable=false,length=100) private String qualification;
    @Column(nullable=false) private boolean verified;
    @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="verified_by",nullable=false) private User verifiedBy;
    @Column(name="expires_at") private Instant expiresAt;
    @Column(name="created_at",nullable=false,updatable=false) private Instant createdAt;
    @PrePersist void create(){createdAt=Instant.now();}
}
