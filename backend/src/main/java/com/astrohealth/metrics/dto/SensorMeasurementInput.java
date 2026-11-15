package com.astrohealth.metrics.dto;

import com.astrohealth.metrics.enums.MetricType;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;

public record SensorMeasurementInput(
        @NotBlank @Size(max = 255) String externalSampleId,
        @NotNull MetricType metricType,
        // HealthKit uses Double values; duration conversions can be repeating decimals.
        // Keep enough scale for the shortest round-trip JSON representation.
        @NotNull @Digits(integer = 8, fraction = 24) BigDecimal value,
        @NotBlank @Size(max = 30) String unit,
        @NotNull @PastOrPresent Instant measuredAt,
        @Size(max = 200) String sourceDevice
) {
}
