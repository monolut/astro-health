package com.astrohealth.exercise.dto;

import com.astrohealth.exercise.enums.ExerciseIntensity;
import com.astrohealth.exercise.enums.ExerciseType;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;

public record CreateExerciseSessionRequest(
        @NotNull ExerciseType exerciseType,
        @NotBlank @Size(max = 100) String name,
        @NotNull Instant startedAt,
        @NotNull @Min(1) @Max(1440) Integer durationMinutes,
        ExerciseIntensity intensity,
        @Min(1) @Max(250) Integer averageHeartRate,
        @Min(1) @Max(250) Integer maximumHeartRate,
        @DecimalMin("0.0") @Digits(integer = 5, fraction = 3) BigDecimal distanceKm,
        @DecimalMin("0.0") @Digits(integer = 4, fraction = 2) BigDecimal speedKph,
        @Min(0) @Max(5000) Integer workloadWatts,
        @DecimalMin("0.0") @Digits(integer = 5, fraction = 2) BigDecimal resistanceLoadKg,
        @Min(1) @Max(1000) Integer setCount,
        @Min(1) @Max(1000) Integer repetitionCount,
        @Size(max = 1000) String notes
) {
}
