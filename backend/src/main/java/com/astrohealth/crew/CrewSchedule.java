package com.astrohealth.crew;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity @Table(name="crew_schedules", indexes=@Index(name="idx_crew_schedule_crew_created", columnList="crew_id,generated_at"))
@Getter @Setter @NoArgsConstructor @Builder @AllArgsConstructor
public class CrewSchedule {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Column(name="crew_id", nullable=false, length=100) private String crewId;
    @Enumerated(EnumType.STRING) @Column(nullable=false, length=20) private CrewScheduleStatus status;
    @Column(name="assignments_json", nullable=false, columnDefinition="text") private String assignmentsJson;
    @Column(name="explanation", nullable=false, length=4000) private String explanation;
    @Column(name="optimization_json",columnDefinition="text") private String optimizationJson;
    @Column(name="generated_at", nullable=false) private Instant generatedAt;
    @Column(name="reviewed_at") private Instant reviewedAt;
    @Version private long version;
}
