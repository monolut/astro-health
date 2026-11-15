package com.astrohealth.analytics.service;

import com.astrohealth.analytics.dto.HealthSummaryResponse;
import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.astronaut.repository.AstronautRepository;
import com.astrohealth.metrics.dto.HealthMetricResponse;
import com.astrohealth.metrics.entity.HealthMetric;
import com.astrohealth.metrics.repository.HealthMetricRepository;
import com.astrohealth.metrics.service.HealthMetricService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;

@Service
@RequiredArgsConstructor
public class HealthSummaryService {
    private final HealthMetricRepository metricRepository;
    private final AstronautRepository astronautRepository;
    private final HealthMetricService healthMetricService;
    private final HealthAnalyticsService analytics;

    @Transactional(readOnly = true)
    public HealthSummaryResponse astronaut() {
        return summary(healthMetricService.getCurrentAstronaut());
    }

    @Transactional(readOnly = true)
    public HealthSummaryResponse doctor(Long astronautId) {
        analytics.authorizeDoctorAstronaut(astronautId);
        return astronautRepository.findById(astronautId).map(this::summary)
                .orElseGet(() -> emptySummary(astronautId));
    }

    private HealthSummaryResponse summary(Astronaut astronaut) {
        Instant now = Instant.now();
        Instant from = now.minus(Duration.ofDays(90));
        return new HealthSummaryResponse(astronaut.getId(), now, from,
                metricRepository.latestByMetricType(astronaut.getId()).stream().map(this::map).toList(),
                metricRepository.findAllByAstronaut_IdAndMeasuredAtGreaterThanEqualOrderByMeasuredAtAscIdAsc(
                        astronaut.getId(), from).stream().map(this::map).toList());
    }

    private HealthSummaryResponse emptySummary(Long astronautId) {
        Instant now = Instant.now();
        return new HealthSummaryResponse(astronautId, now, now.minus(Duration.ofDays(90)), java.util.List.of(), java.util.List.of());
    }

    private HealthMetricResponse map(HealthMetric metric) {
        return new HealthMetricResponse(metric.getId(), metric.getAstronaut().getId(), metric.getMetricType(),
                metric.getValue(), metric.getUnit(), metric.getMeasuredAt(), metric.getSource(),
                metric.getExternalReference(), metric.getSourceDevice(), metric.getCreatedAt());
    }
}
