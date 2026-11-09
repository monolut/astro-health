package com.astrohealth.metrics.dto;

import com.astrohealth.metrics.enums.MetricSource;
import com.astrohealth.metrics.enums.MetricType;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;

public record CreateHealthMetricRequest(

        @NotNull(message = "Metric type is required")
        MetricType metricType,

        @NotNull(message = "Metric value is required")
        @DecimalMin(value = "0.0", message = "Metric value cannot be negative")
        BigDecimal value,

        @NotBlank(message = "Unit is required")
        @Size(max = 30)
        String unit,

        @NotNull(message = "Measurement timestamp is required")
        Instant measuredAt,

        @NotNull(message = "Metric source is required")
        MetricSource source,

        @Size(max = 255)
        String externalReference

) {
}