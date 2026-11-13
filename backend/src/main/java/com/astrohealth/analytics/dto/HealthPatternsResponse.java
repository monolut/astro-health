package com.astrohealth.analytics.dto;
import java.time.Instant;
import java.util.List;
public record HealthPatternsResponse(Long astronautId, Instant analyzedAt,
        int minimumBaselineSamples, List<HealthPattern> patterns) {}
