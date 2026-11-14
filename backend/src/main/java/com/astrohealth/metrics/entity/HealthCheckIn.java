package com.astrohealth.metrics.entity;

import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.metrics.enums.CheckInType;

import jakarta.persistence.*;

import lombok.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(
        name = "health_check_ins",
        uniqueConstraints = {
                @UniqueConstraint(
                        name = "uk_checkin_astronaut_date_type",
                        columnNames = {
                                "astronaut_id",
                                "check_in_date",
                                "check_in_type"
                        }
                )
        },
        indexes = {
                @Index(
                        name = "idx_checkin_astronaut_date",
                        columnList = "astronaut_id, check_in_date"
                )
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class HealthCheckIn {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "astronaut_id", nullable = false)
    private Astronaut astronaut;

    @Enumerated(EnumType.STRING)
    @Column(name = "check_in_type", nullable = false, length = 20)
    private CheckInType type;

    @Column(name = "check_in_date", nullable = false)
    private LocalDate checkInDate;

    @Column(name = "symptom_severity", length = 30)
    private String symptomSeverity;

    @Column(name = "reported_symptoms", length = 2000)
    private String reportedSymptoms;

    @Column(length = 2000)
    private String observations;

    @Column(name = "submitted_at", nullable = false, updatable = false)
    private Instant submittedAt;

    @OneToMany(mappedBy = "checkIn", fetch = FetchType.LAZY)
    @Builder.Default
    private List<HealthMetric> metrics = new ArrayList<>();

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();

        createdAt = now;
        updatedAt = now;

        if (submittedAt == null) {
            submittedAt = now;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = Instant.now();
    }
}
