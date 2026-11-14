package com.astrohealth.analytics.dto;

import com.astrohealth.metrics.enums.MetricType;
import java.math.BigDecimal;

public record TrendSummary(MetricType metricType, String unit, long measurementCount,
        BigDecimal averageValue, BigDecimal minimumValue, BigDecimal maximumValue,
        BigDecimal firstValue, BigDecimal latestValue, BigDecimal absoluteChange,
        BigDecimal previousPeriodAverage, Long previousPeriodCount,
        BigDecimal percentageChange) {}
