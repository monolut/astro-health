package com.astrohealth.analytics.repository;

import com.astrohealth.metrics.enums.MetricType;
import java.math.BigDecimal;

public interface MetricAggregate {
    Long getAstronautId();
    MetricType getMetricType();
    String getUnit();
    Long getMeasurementCount();
    BigDecimal getAverageValue();
    BigDecimal getMinimumValue();
    BigDecimal getMaximumValue();
}
