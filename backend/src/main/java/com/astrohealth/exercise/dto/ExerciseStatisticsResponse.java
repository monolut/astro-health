package com.astrohealth.exercise.dto;

public record ExerciseStatisticsResponse(
        long todaySessionCount,
        long todayDurationMinutes,
        long sevenDaySessionCount,
        long sevenDayDurationMinutes,
        long sevenDayCardioMinutes,
        long sevenDayResistanceMinutes
) {
}
