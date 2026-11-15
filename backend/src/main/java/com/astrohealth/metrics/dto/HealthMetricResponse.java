package com.astrohealth.metrics.dto;

import com.astrohealth.metrics.enums.MetricSource;
import com.astrohealth.metrics.enums.MetricType;

import java.math.BigDecimal;
import java.time.Instant;

public record HealthMetricResponse(
        Long id,
        Long astronautId,
        MetricType metricType,
        BigDecimal value,
        String unit,
        Instant measuredAt,
        MetricSource source,
        String externalReference,
        String sourceDevice,
        Instant createdAt
) {
}
