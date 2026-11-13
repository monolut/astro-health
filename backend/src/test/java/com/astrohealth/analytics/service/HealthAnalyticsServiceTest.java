package com.astrohealth.analytics.service;

import com.astrohealth.analytics.repository.MetricAggregate;
import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.auth.repository.UserRepository;
import com.astrohealth.alerts.repository.MedicalAlertRepository;
import com.astrohealth.alerts.enums.AlertStatus;
import com.astrohealth.analytics.repository.AlertCountRow;
import com.astrohealth.metrics.entity.HealthMetric;
import com.astrohealth.metrics.enums.*;
import com.astrohealth.metrics.repository.*;
import com.astrohealth.metrics.service.HealthMetricService;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.*;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class HealthAnalyticsServiceTest {
    @Test void monitoringExcludesResolvedAlertsFromOpenAlertCounts() {
        UserRepository users = mock(UserRepository.class);
        HealthMetricRepository metrics = mock(HealthMetricRepository.class);
        HealthCheckInRepository checkIns = mock(HealthCheckInRepository.class);
        MedicalAlertRepository alerts = mock(MedicalAlertRepository.class);
        User doctor = User.builder().id(UUID.randomUUID()).role(UserRole.DOCTOR).crewId("crew-a").build();
        Astronaut astronaut = Astronaut.builder().id(44L).fullName("A. Crew").build();
        User member = User.builder().id(UUID.randomUUID()).role(UserRole.ASTRONAUT).crewId("crew-a").astronaut(astronaut).build();
        when(users.findAllByCrewIdAndRoleAndAstronautIsNotNull("crew-a", UserRole.ASTRONAUT)).thenReturn(List.of(member));
        when(metrics.latestForAstronauts(List.of(44L))).thenReturn(List.of());
        when(checkIns.latestForAstronauts(List.of(44L))).thenReturn(List.of());
        when(alerts.latestByAstronauts(List.of(44L))).thenReturn(List.of());
        when(metrics.aggregateForAstronauts(List.of(44L))).thenReturn(List.of());
        when(alerts.countByAstronauts(List.of(44L))).thenReturn(List.of(alertCount(AlertStatus.ACTIVE, 2),
                alertCount(AlertStatus.ACKNOWLEDGED, 1), alertCount(AlertStatus.RESOLVED, 7)));
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(doctor, null, List.of()));
        try {
            var row = new HealthAnalyticsService(metrics, mock(HealthMetricService.class), users, checkIns, alerts)
                    .monitoring().astronauts().getFirst();
            assertEquals(2, row.activeAlertCount());
            assertEquals(1, row.acknowledgedAlertCount());
        } finally { SecurityContextHolder.clearContext(); }
        verify(alerts, never()).save(any());
    }
    @Test void doctorCannotAnalyzeAstronautOutsideCrew() {
        UserRepository users = mock(UserRepository.class);
        HealthMetricRepository metrics = mock(HealthMetricRepository.class);
        when(users.existsByAstronaut_IdAndCrewId(44L, "crew-a")).thenReturn(false);
        User doctor = User.builder().id(UUID.randomUUID()).role(UserRole.DOCTOR).crewId("crew-a").build();
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(doctor, null, List.of()));
        HealthAnalyticsService service = new HealthAnalyticsService(metrics,
                mock(HealthMetricService.class), users, mock(HealthCheckInRepository.class), mock(MedicalAlertRepository.class));
        try {
            assertThrows(AccessDeniedException.class, () -> service.doctorTrends(44L, "7d", null, null, null, 0, 20));
        } finally { SecurityContextHolder.clearContext(); }
        verifyNoInteractions(metrics);
    }
    @Test void computesChangeByTypeAndCompatibleUnitAndAvoidsDivisionByZero() {
        HealthMetricRepository metrics = mock(HealthMetricRepository.class);
        HealthMetricService metricService = mock(HealthMetricService.class);
        UserRepository users = mock(UserRepository.class);
        Astronaut astronaut = Astronaut.builder().id(44L).build();
        when(metricService.getCurrentAstronaut()).thenReturn(astronaut);
        MetricAggregate currentBpm = aggregate(MetricType.HEART_RATE, "bpm", 2, "100", "90", "110");
        MetricAggregate priorBpm = aggregate(MetricType.HEART_RATE, "bpm", 2, "80", "70", "90");
        MetricAggregate currentPercent = aggregate(MetricType.HEART_RATE, "%", 1, "50", "50", "50");
        MetricAggregate priorPercent = aggregate(MetricType.HEART_RATE, "%", 1, "0", "0", "0");
        when(metrics.aggregateByPeriod(eq(44L), any(), any(), isNull())).thenReturn(
                List.of(currentBpm, currentPercent), List.of(priorBpm, priorPercent));
        HealthMetric first = metric(1L, "92", "bpm", "2026-01-01T00:00:00Z");
        HealthMetric last = metric(2L, "108", "bpm", "2026-01-02T00:00:00Z");
        when(metrics.findFirstByAstronaut_IdAndMetricTypeAndUnitAndMeasuredAtGreaterThanEqualAndMeasuredAtLessThanOrderByMeasuredAtAscIdAsc(eq(44L), eq(MetricType.HEART_RATE), eq("bpm"), any(), any())).thenReturn(Optional.of(first));
        when(metrics.findFirstByAstronaut_IdAndMetricTypeAndUnitAndMeasuredAtGreaterThanEqualAndMeasuredAtLessThanOrderByMeasuredAtDescIdDesc(eq(44L), eq(MetricType.HEART_RATE), eq("bpm"), any(), any())).thenReturn(Optional.of(last));
        HealthMetric onlyPercent = metric(3L, "50", "%", "2026-01-02T00:00:00Z");
        when(metrics.findFirstByAstronaut_IdAndMetricTypeAndUnitAndMeasuredAtGreaterThanEqualAndMeasuredAtLessThanOrderByMeasuredAtAscIdAsc(eq(44L), eq(MetricType.HEART_RATE), eq("%"), any(), any())).thenReturn(Optional.of(onlyPercent));
        when(metrics.findFirstByAstronaut_IdAndMetricTypeAndUnitAndMeasuredAtGreaterThanEqualAndMeasuredAtLessThanOrderByMeasuredAtDescIdDesc(eq(44L), eq(MetricType.HEART_RATE), eq("%"), any(), any())).thenReturn(Optional.of(onlyPercent));
        when(metrics.findHistory(eq(44L), any(), any(), isNull(), any(Pageable.class))).thenReturn(new PageImpl<>(List.of(first, last)));
        HealthAnalyticsService service = new HealthAnalyticsService(metrics, metricService, users, mock(HealthCheckInRepository.class), mock(MedicalAlertRepository.class));

        var response = service.astronautTrends("custom", LocalDate.parse("2026-01-01"), LocalDate.parse("2026-01-02"), null, 0, 50);
        assertEquals(2, response.summaries().size());
        var bpm = response.summaries().stream().filter(s -> s.unit().equals("bpm")).findFirst().orElseThrow();
        var pct = response.summaries().stream().filter(s -> s.unit().equals("%")).findFirst().orElseThrow();
        assertEquals(0, new BigDecimal("16").compareTo(bpm.absoluteChange()));
        assertEquals(0, new BigDecimal("25.0000").compareTo(bpm.percentageChange()));
        assertNull(pct.percentageChange());
        assertEquals(2, response.history().size());
    }

    private MetricAggregate aggregate(MetricType type, String unit, long count, String avg, String min, String max) {
        return new MetricAggregate() {
            public Long getAstronautId() { return 44L; }
            public MetricType getMetricType() { return type; }
            public String getUnit() { return unit; }
            public Long getMeasurementCount() { return count; }
            public BigDecimal getAverageValue() { return new BigDecimal(avg); }
            public BigDecimal getMinimumValue() { return new BigDecimal(min); }
            public BigDecimal getMaximumValue() { return new BigDecimal(max); }
        };
    }
    private AlertCountRow alertCount(AlertStatus status, long count) {
        return new AlertCountRow() {
            public Long getAstronautId() { return 44L; }
            public AlertStatus getStatus() { return status; }
            public Long getCount() { return count; }
        };
    }
    private HealthMetric metric(Long id, String value, String unit, String at) {
        return HealthMetric.builder().id(id).metricType(MetricType.HEART_RATE).value(new BigDecimal(value)).unit(unit)
                .measuredAt(Instant.parse(at)).source(MetricSource.MANUAL).build();
    }
}
