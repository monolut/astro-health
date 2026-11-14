package com.astrohealth.exercise.dto;

import jakarta.validation.constraints.*;
import java.time.Instant;

public record CreateExerciseSessionRequest(
        @NotBlank @Size(max = 80) String exerciseType,
        @NotNull @Min(1) @Max(600) Integer durationMinutes,
        @NotNull @Min(1) @Max(5) Integer intensity,
        @Min(0) @Max(100) Integer recoveryScore,
        @NotNull @PastOrPresent Instant startedAt,
        @Size(max = 1000) String notes
) {}
