package com.astrohealth.metrics.entity;

import com.astrohealth.astronaut.entity.Astronaut;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "health_metric_sensor_sync_state")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SensorSyncState {
    @Id
    @Column(name = "astronaut_id")
    private Long astronautId;

    @MapsId
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "astronaut_id", nullable = false)
    private Astronaut astronaut;

    @Column(name = "last_synchronized_at", nullable = false)
    private Instant lastSynchronizedAt;
}
