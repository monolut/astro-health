package com.astrohealth.analytics.dto;

import com.astrohealth.metrics.enums.MetricSource;
import com.astrohealth.metrics.enums.MetricType;
import java.math.BigDecimal;
import java.time.Instant;

public record MetricPoint(Long id, MetricType metricType, BigDecimal value,
        String unit, Instant measuredAt, MetricSource source) {}
