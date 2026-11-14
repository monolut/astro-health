package com.astrohealth.nasa.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;

@Entity
@Table(name = "nasa_sync_state")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class NasaSyncState {
    @Id @Column(length = 24) private String source;
    @Column(nullable = false, length = 20) private String status;
    @Column(name = "last_attempt_at", nullable = false) private Instant lastAttemptAt;
    @Column(name = "last_success_at") private Instant lastSuccessAt;
    @Column(name = "records_imported", nullable = false) private int recordsImported;
    @Column(name = "error_summary", length = 500) private String errorSummary;
}
