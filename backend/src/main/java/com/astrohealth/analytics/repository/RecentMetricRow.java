package com.astrohealth.analytics.repository;
import com.astrohealth.metrics.enums.MetricType;
import java.math.BigDecimal;
import java.time.Instant;
public interface RecentMetricRow { Long getId(); MetricType getMetricType(); BigDecimal getValue(); String getUnit(); Instant getMeasuredAt(); }
