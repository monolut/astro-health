package com.astrohealth.analytics.repository;

import com.astrohealth.metrics.enums.MetricSource;
import com.astrohealth.metrics.enums.MetricType;
import java.math.BigDecimal;
import java.time.Instant;

public interface LatestMetricRow {
    Long getAstronautId(); Long getMetricId(); MetricType getMetricType();
    BigDecimal getValue(); String getUnit(); Instant getMeasuredAt(); MetricSource getSource();
}
