package com.astrohealth.analytics.dto;

import com.astrohealth.metrics.enums.MetricSource;
import com.astrohealth.metrics.enums.MetricType;
import java.math.BigDecimal;

public record TimelineMetric(Long id, MetricType metricType, BigDecimal value,
        String unit, MetricSource source) {}
