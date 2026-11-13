package com.astrohealth.analytics.dto;
import com.astrohealth.metrics.enums.MetricType;
import java.math.BigDecimal;
public record MonitoringMetricSummary(MetricType metricType, String unit, long count,
        BigDecimal average, BigDecimal minimum, BigDecimal maximum) {}
