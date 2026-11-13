package com.astrohealth.analytics.dto;
import com.astrohealth.metrics.enums.MetricType;
import java.math.BigDecimal;
import java.time.Instant;
public record HealthPattern(String patternType, MetricType metricType, String unit,
        String description, Instant periodStart, Instant periodEnd,
        BigDecimal baselineValue, BigDecimal recentAverage, String direction,
        String dataSufficiency, long baselineSampleCount, long recentSampleCount) {}
