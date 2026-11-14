package com.astrohealth.metrics.dto;

import com.astrohealth.metrics.enums.MetricType;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;

public record CreateQuickUpdateRequest(

        @NotNull(message = "Metric type is required")
        MetricType metricType,

        @NotNull(message = "Value is required")
        @DecimalMin(value = "0.0", message = "Value cannot be negative")
        @Digits(integer = 8, fraction = 4)
        BigDecimal value,

        @NotBlank(message = "Unit is required")
        @Size(max = 30)
        String unit,

        @NotNull(message = "Measurement time is required")
        @PastOrPresent(message = "Measurement time cannot be in the future")
        Instant measuredAt,

        @Size(max = 255)
        String externalReference


) {
}