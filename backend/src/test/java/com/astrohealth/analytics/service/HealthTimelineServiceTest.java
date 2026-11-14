package com.astrohealth.analytics.service;

import com.astrohealth.alerts.repository.MedicalAlertRepository;
import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.metrics.entity.HealthMetric;
import com.astrohealth.metrics.enums.*;
import com.astrohealth.metrics.repository.*;
import com.astrohealth.metrics.service.HealthMetricService;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class HealthTimelineServiceTest {
    @Test void quickUpdatesAreChronologicalDescendingAndPaged() {
        HealthMetricService astronautService = mock(HealthMetricService.class);
        HealthMetricRepository metrics = mock(HealthMetricRepository.class);
        HealthCheckInRepository checkIns = mock(HealthCheckInRepository.class);
        when(astronautService.getCurrentAstronaut()).thenReturn(Astronaut.builder().id(44L).build());
        HealthMetric earlier = metric(1L, "2026-01-01T10:00:00Z");
        HealthMetric later = metric(2L, "2026-01-02T10:00:00Z");
        when(metrics.findAllByAstronaut_IdAndCheckInIsNullAndSourceAndMeasuredAtGreaterThanEqualAndMeasuredAtLessThan(
                eq(44L), eq(MetricSource.MANUAL), any(), any(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(later, earlier)));
        when(metrics.countByAstronaut_IdAndCheckInIsNullAndSourceAndMeasuredAtGreaterThanEqualAndMeasuredAtLessThan(
                eq(44L), eq(MetricSource.MANUAL), any(), any())).thenReturn(2L);
        var service = new HealthTimelineService(astronautService, mock(HealthAnalyticsService.class),
                metrics, checkIns, mock(MedicalAlertRepository.class));
        var response = service.astronaut(LocalDate.parse("2026-01-01"), LocalDate.parse("2026-01-03"), "QUICK_UPDATE", 1, 1);
        assertEquals(2, response.totalElements());
        assertEquals(1, response.items().size());
        assertEquals(1L, response.items().getFirst().eventId());
    }
    private HealthMetric metric(Long id, String timestamp) {
        return HealthMetric.builder().id(id).metricType(MetricType.HEART_RATE).value(BigDecimal.TEN)
                .unit("bpm").measuredAt(Instant.parse(timestamp)).source(MetricSource.MANUAL).build();
    }
}
