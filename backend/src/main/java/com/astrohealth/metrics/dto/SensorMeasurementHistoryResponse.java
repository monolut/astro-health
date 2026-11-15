package com.astrohealth.metrics.dto;

import org.springframework.data.domain.Page;

import java.time.Instant;
import java.util.List;

public record SensorMeasurementHistoryResponse(
        List<HealthMetricResponse> latestMeasurements,
        Page<HealthMetricResponse> history,
        Instant lastSynchronizedAt
) {
}
