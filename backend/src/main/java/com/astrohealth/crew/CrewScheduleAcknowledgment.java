package com.astrohealth.crew;

import com.astrohealth.auth.entity.User;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity @Table(name="crew_schedule_acknowledgments",uniqueConstraints=@UniqueConstraint(name="uk_crew_schedule_ack_user",columnNames={"schedule_id","user_id"}))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class CrewScheduleAcknowledgment {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="schedule_id",nullable=false) private CrewSchedule schedule;
    @ManyToOne(fetch=FetchType.LAZY,optional=false) @JoinColumn(name="user_id",nullable=false) private User user;
    @Column(name="schedule_version",nullable=false) private long scheduleVersion;
    @Column(name="acknowledged_at",nullable=false) private Instant acknowledgedAt;
    @PrePersist void stamp(){if(acknowledgedAt==null)acknowledgedAt=Instant.now();}
}
