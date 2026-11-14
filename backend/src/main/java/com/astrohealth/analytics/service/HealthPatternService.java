package com.astrohealth.analytics.service;

import com.astrohealth.analytics.dto.*;
import com.astrohealth.analytics.repository.MetricAggregate;
import com.astrohealth.analytics.repository.RecentMetricRow;
import com.astrohealth.metrics.enums.CheckInType;
import com.astrohealth.metrics.repository.HealthCheckInRepository;
import com.astrohealth.metrics.repository.HealthMetricRepository;
import com.astrohealth.metrics.service.HealthMetricService;
import com.astrohealth.metrics.enums.MetricType;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;

@Service @RequiredArgsConstructor
public class HealthPatternService {
    private final HealthAnalyticsService analytics;
    private final HealthMetricService healthMetricService;
    private final HealthMetricRepository metricRepository;
    private final HealthCheckInRepository checkInRepository;
    @Value("${app.analytics.minimum-samples:5}") private int configuredMinimumSamples;

    @Transactional(readOnly = true)
    public HealthPatternsResponse astronaut() {
        return analyze(healthMetricService.getCurrentAstronaut().getId());
    }
    @Transactional(readOnly = true)
    public HealthPatternsResponse doctor(Long astronautId) {
        analytics.authorizeDoctorAstronaut(astronautId);
        return analyze(astronautId);
    }
    private HealthPatternsResponse analyze(Long astronautId) {
        Instant now = Instant.now();
        Instant recentFrom = now.minus(Duration.ofDays(7));
        Instant baselineFrom = recentFrom.minus(Duration.ofDays(30));
        int minSamples = Math.max(1, configuredMinimumSamples);
        List<MetricAggregate> baselines = metricRepository.aggregateByPeriod(astronautId, baselineFrom, recentFrom, null);
        List<MetricAggregate> recents = metricRepository.aggregateByPeriod(astronautId, recentFrom, now, null);
        Map<String, MetricAggregate> baselineByKey = new HashMap<>(), recentByKey = new HashMap<>();
        baselines.forEach(a -> baselineByKey.put(key(a.getMetricType(), a.getUnit()), a));
        recents.forEach(a -> recentByKey.put(key(a.getMetricType(), a.getUnit()), a));
        Set<String> keys = new TreeSet<>(); keys.addAll(baselineByKey.keySet()); keys.addAll(recentByKey.keySet());
        List<RecentMetricRow> recentPoints = metricRepository.recentThreePerMetric(astronautId, recentFrom, now);
        List<HealthPattern> patterns = new ArrayList<>();
        if (keys.isEmpty()) patterns.add(new HealthPattern("INSUFFICIENT_DATA", null, null,
                "There are no measurements in the analysis periods; individual patterns cannot yet be assessed.", baselineFrom, now, null, null, null, "INSUFFICIENT", 0, 0));
        for (String key : keys) {
            MetricAggregate baseline = baselineByKey.get(key), recent = recentByKey.get(key);
            MetricAggregate identity = recent != null ? recent : baseline;
            long baselineCount = baseline == null ? 0 : baseline.getMeasurementCount();
            long recentCount = recent == null ? 0 : recent.getMeasurementCount();
            BigDecimal baselineAvg = baseline == null ? null : baseline.getAverageValue();
            BigDecimal recentAvg = recent == null ? null : recent.getAverageValue();
            if (baselineCount < minSamples) {
                patterns.add(new HealthPattern("INSUFFICIENT_DATA", identity.getMetricType(), identity.getUnit(),
                        "Not enough compatible historical measurements to establish an individual baseline.", baselineFrom, recentFrom,
                        baselineAvg, recentAvg == null ? null : scale(recentAvg), null, "INSUFFICIENT", baselineCount, recentCount));
                continue;
            }
            if (recentCount == 0) {
                patterns.add(new HealthPattern("INSUFFICIENT_DATA", identity.getMetricType(), identity.getUnit(),
                        "No measurements were recorded in the recent seven-day period.", recentFrom, now,
                        scale(baselineAvg), null, null, "INSUFFICIENT", baselineCount, 0));
                continue;
            }
            if (baselineAvg.compareTo(recentAvg) != 0) {
                String direction = recentAvg.compareTo(baselineAvg) > 0 ? "UPWARD" : "DOWNWARD";
                patterns.add(new HealthPattern("PERSONAL_BASELINE_CHANGE", identity.getMetricType(), identity.getUnit(),
                        "The recent seven-day average differs from this astronaut's preceding 30-day average.", recentFrom, now,
                        scale(baselineAvg), scale(recentAvg), direction, "SUFFICIENT", baselineCount, recentCount));
            }
            List<RecentMetricRow> lastThree = recentPoints.stream()
                    .filter(m -> m.getMetricType() == identity.getMetricType() && Objects.equals(m.getUnit(), identity.getUnit()))
                    .sorted(Comparator.comparing(RecentMetricRow::getMeasuredAt)).toList();
            if (lastThree.size() == 3) {
                int d1 = lastThree.get(1).getValue().compareTo(lastThree.get(0).getValue());
                int d2 = lastThree.get(2).getValue().compareTo(lastThree.get(1).getValue());
                if (d1 > 0 && d2 > 0 || d1 < 0 && d2 < 0) {
                    patterns.add(new HealthPattern("SUSTAINED_DIRECTIONAL_TREND", identity.getMetricType(), identity.getUnit(),
                            "The three latest compatible measurements move consistently in one direction.",
                            lastThree.getFirst().getMeasuredAt(), lastThree.getLast().getMeasuredAt(), scale(baselineAvg), scale(recentAvg),
                            d1 > 0 ? "UPWARD" : "DOWNWARD", "SUFFICIENT", baselineCount, recentCount));
                }
            }
        }
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        LocalDate completedFrom = today.minusDays(7), completedTo = today.minusDays(1);
        Map<LocalDate, Set<CheckInType>> checkInsByDate = new HashMap<>();
        checkInRepository.findAllByAstronaut_IdAndCheckInDateBetween(astronautId, completedFrom, completedTo)
                .forEach(c -> checkInsByDate.computeIfAbsent(c.getCheckInDate(), ignored -> EnumSet.noneOf(CheckInType.class)).add(c.getType()));
        List<LocalDate> missing = new ArrayList<>();
        for (LocalDate date = completedFrom; !date.isAfter(completedTo); date = date.plusDays(1))
            for (CheckInType type : CheckInType.values()) if (!checkInsByDate.getOrDefault(date, Set.of()).contains(type)) missing.add(date);
        if (!missing.isEmpty()) patterns.add(new HealthPattern("MISSING_SCHEDULED_CHECK_INS", null, null,
                "One or more scheduled check-in types were not submitted on completed mission dates in the last seven days.",
                completedFrom.atStartOfDay(ZoneOffset.UTC).toInstant(), today.atStartOfDay(ZoneOffset.UTC).toInstant(),
                null, null, null, "SUFFICIENT", 0, missing.size()));
        return new HealthPatternsResponse(astronautId, now, minSamples, List.copyOf(patterns));
    }
    private String key(MetricType type, String unit) { return type.name() + "\u0000" + unit; }
    private BigDecimal scale(BigDecimal v) { return v == null ? null : v.setScale(Math.max(4, v.scale()), java.math.RoundingMode.HALF_UP); }
}
