package com.astrohealth.ai.longitudinal.service;

import com.astrohealth.ai.longitudinal.dto.LongitudinalResponses.MetricComparison;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.*;

public final class MeasurementBaselineAnalyzer {
    private MeasurementBaselineAnalyzer() {}
    public record Observation(String metricType, String unit, Instant measuredAt, BigDecimal value, String source) {}

    public static List<MetricComparison> compare(List<Observation> observations, Instant recentFrom,
                                                  Instant recentTo, int minimumBaselineSamples) {
        int requiredBaselineSamples = Math.max(1, minimumBaselineSamples);
        Map<String,List<Observation>> groups = new LinkedHashMap<>();
        observations.stream()
                .filter(o -> "MANUAL".equals(o.source()) || "SENSOR".equals(o.source()))
                .filter(o -> !o.measuredAt().isBefore(recentFrom.minusSeconds(30L * 86400)) && o.measuredAt().isBefore(recentTo))
                .forEach(o -> groups.computeIfAbsent(o.metricType() + "|" + o.unit(), ignored -> new ArrayList<>()).add(o));
        return groups.values().stream().map(group -> {
            Observation first = group.get(0);
            List<Observation> recent = group.stream().filter(o -> !o.measuredAt().isBefore(recentFrom)).toList();
            List<Observation> baseline = group.stream().filter(o -> o.measuredAt().isBefore(recentFrom)).toList();
            if (recent.isEmpty()) return null;
            BigDecimal recentAverage = average(recent);
            BigDecimal baselineAverage = baseline.size() >= requiredBaselineSamples ? average(baseline) : null;
            String classification = baselineAverage == null ? "INSUFFICIENT_PERSONAL_BASELINE" : "DESCRIPTIVE_COMPARISON_AVAILABLE";
            String evidence = recent.size() + " manual/sensor measurement(s) in the recent period" + (baselineAverage == null
                    ? "; personal baseline unavailable because " + baseline.size() + " prior comparable measurement(s) is below the configured minimum of " + requiredBaselineSamples
                    : "; compared with " + baseline.size() + " personal measurement(s) from the preceding 30 days");
            return new MetricComparison(first.metricType(), first.unit(), classification, recent.size(), baseline.size(), recentAverage, baselineAverage, evidence);
        }).filter(Objects::nonNull).toList();
    }

    private static BigDecimal average(List<Observation> values) {
        return values.stream().map(Observation::value).reduce(BigDecimal.ZERO, BigDecimal::add)
                .divide(BigDecimal.valueOf(values.size()), 4, RoundingMode.HALF_UP);
    }
}
