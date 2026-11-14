package com.astrohealth.exercise.dto;

import com.astrohealth.metrics.enums.MetricSource;
import java.time.Instant;

public record ExerciseSessionResponse(Long id, Long astronautId, String exerciseType,
        Integer durationMinutes, Integer intensity, Integer recoveryScore, Instant startedAt,
        String notes, MetricSource source) {}
