package com.astrohealth.exercise.dto;

import com.astrohealth.exercise.enums.ExerciseIntensity;
import com.astrohealth.exercise.enums.ExerciseType;
import com.astrohealth.metrics.enums.MetricSource;

import java.math.BigDecimal;
import java.time.Instant;

public record ExerciseSessionResponse(
        Long id,
        ExerciseType exerciseType,
        String name,
        Instant startedAt,
        Integer durationMinutes,
        ExerciseIntensity intensity,
        Integer averageHeartRate,
        Integer maximumHeartRate,
        BigDecimal distanceKm,
        BigDecimal speedKph,
        Integer workloadWatts,
        BigDecimal resistanceLoadKg,
        Integer setCount,
        Integer repetitionCount,
        String notes,
        Instant createdAt,
        MetricSource source
) {
}
