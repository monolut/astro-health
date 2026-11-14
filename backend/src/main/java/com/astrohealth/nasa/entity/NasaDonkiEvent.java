package com.astrohealth.nasa.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity
@Table(name = "nasa_donki_events", uniqueConstraints = @UniqueConstraint(name = "uk_nasa_donki_type_external", columnNames = {"event_type", "external_id"}), indexes = @Index(name = "idx_nasa_donki_event_date", columnList = "event_date"))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class NasaDonkiEvent {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "event_type", nullable = false, length = 12) private String eventType;
    @Column(name = "external_id", nullable = false, length = 180) private String externalId;
    @Column(nullable = false, length = 500) private String title;
    @Column(name = "event_date") private Instant eventDate;
    @Column(name = "peak_time") private Instant peakTime;
    @Column(name = "end_time") private Instant endTime;
    @Column(length = 80) private String classification;
    @Column(length = 180) private String location;
    @Column(length = 1000) private String description;
    @Column(name = "associated_events", columnDefinition = "text") private String associatedEvents;
    @Column(name = "source_url", length = 1200) private String sourceUrl;
    @Column(name = "raw_payload", columnDefinition = "text") private String rawPayload;
    @Column(name = "retrieved_at", nullable = false) private Instant retrievedAt;
}
