package com.astrohealth.analytics.dto;

import com.astrohealth.metrics.dto.HealthMetricResponse;
import java.time.Instant;
import java.util.List;

public record HealthSummaryResponse(
        Long astronautId,
        Instant generatedAt,
        Instant historyFrom,
        List<HealthMetricResponse> latest,
        List<HealthMetricResponse> history
) {}
