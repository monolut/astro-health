package com.astrohealth.metrics.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;

public record CreateAppleWatchHeartRateRequest(
        @NotBlank @Size(max = 100) String sampleId,
        @NotNull @DecimalMin("25") @DecimalMax("240") BigDecimal beatsPerMinute,
        @NotNull @PastOrPresent Instant measuredAt
) {
}
