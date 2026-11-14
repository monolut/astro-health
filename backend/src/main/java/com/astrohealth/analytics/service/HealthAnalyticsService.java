package com.astrohealth.analytics.service;

import com.astrohealth.analytics.dto.*;
import com.astrohealth.analytics.repository.MetricAggregate;
import com.astrohealth.analytics.repository.LatestMetricRow;
import com.astrohealth.analytics.repository.LatestCheckInRow;
import com.astrohealth.analytics.repository.AlertCountRow;
import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.auth.repository.UserRepository;
import com.astrohealth.metrics.entity.HealthMetric;
import com.astrohealth.metrics.enums.MetricType;
import com.astrohealth.metrics.repository.HealthMetricRepository;
import com.astrohealth.metrics.repository.HealthCheckInRepository;
import com.astrohealth.alerts.repository.MedicalAlertRepository;
import com.astrohealth.alerts.enums.AlertStatus;
import com.astrohealth.metrics.service.HealthMetricService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.math.*;
import java.time.LocalDate;
import java.util.*;

@Service @RequiredArgsConstructor
public class HealthAnalyticsService {
    private final HealthMetricRepository metricRepository;
    private final HealthMetricService healthMetricService;
    private final UserRepository userRepository;
    private final HealthCheckInRepository checkInRepository;
    private final MedicalAlertRepository alertRepository;

    @Transactional(readOnly = true)
    public TrendResponse astronautTrends(String range, LocalDate from, LocalDate to,
            MetricType metricType, int page, int size) {
        Astronaut a = healthMetricService.getCurrentAstronaut();
        return trends(a.getId(), range, from, to, metricType, page, size);
    }

    @Transactional(readOnly = true)
    public TrendResponse doctorTrends(Long astronautId, String range, LocalDate from,
            LocalDate to, MetricType metricType, int page, int size) {
        authorizeDoctorAstronaut(astronautId);
        return trends(astronautId, range, from, to, metricType, page, size);
    }

    public void authorizeDoctorAstronaut(Long astronautId) {
        User doctor = currentDoctor();
        if (doctor.getCrewId() == null || doctor.getCrewId().isBlank()
                || !userRepository.existsByAstronaut_IdAndCrewId(astronautId, doctor.getCrewId()))
            throw new AccessDeniedException("You cannot access this astronaut");
    }

    @Transactional(readOnly = true)
    public MonitoringResponse monitoring() {
        User doctor = currentDoctor();
        String crewId = doctor.getCrewId();
        if (crewId == null || crewId.isBlank()) throw new AccessDeniedException("Doctor is not assigned to a crew");
        List<User> crewMembers = userRepository.findAllByCrewIdAndRoleAndAstronautIsNotNull(crewId, UserRole.ASTRONAUT);
        List<Long> astronautIds = crewMembers.stream().map(u -> u.getAstronaut().getId()).toList();
        if (astronautIds.isEmpty()) return new MonitoringResponse(crewId, java.time.Instant.now(), List.of());
        Map<Long, LatestMetricRow> latestMetrics = new HashMap<>();
        metricRepository.latestForAstronauts(astronautIds).forEach(row -> latestMetrics.put(row.getAstronautId(), row));
        Map<Long, LatestCheckInRow> latestChecks = new HashMap<>();
        checkInRepository.latestForAstronauts(astronautIds).forEach(row -> latestChecks.put(row.getAstronautId(), row));
        Map<Long, java.time.Instant> latestAlerts = new HashMap<>();
        alertRepository.latestByAstronauts(astronautIds).forEach(row -> latestAlerts.put(row.getAstronautId(), row.getLatestAlertAt()));
        Map<Long, Map<AlertStatus, Long>> alertCounts = new HashMap<>();
        for (AlertCountRow row : alertRepository.countByAstronauts(astronautIds))
            alertCounts.computeIfAbsent(row.getAstronautId(), ignored -> new EnumMap<>(AlertStatus.class)).put(row.getStatus(), row.getCount());
        Map<Long, List<MonitoringMetricSummary>> summaries = new HashMap<>();
        for (MetricAggregate row : metricRepository.aggregateForAstronauts(astronautIds))
            summaries.computeIfAbsent(row.getAstronautId(), ignored -> new ArrayList<>()).add(
                    new MonitoringMetricSummary(row.getMetricType(), row.getUnit(), row.getMeasurementCount(),
                            scale(row.getAverageValue()), row.getMinimumValue(), row.getMaximumValue()));
        List<MonitoringAstronaut> astronauts = crewMembers.stream().map(member -> {
            var astronaut = member.getAstronaut(); Long id = astronaut.getId();
            LatestMetricRow metric = latestMetrics.get(id); LatestCheckInRow check = latestChecks.get(id);
            MetricPoint point = metric == null ? null : new MetricPoint(metric.getMetricId(), metric.getMetricType(),
                    metric.getValue(), metric.getUnit(), metric.getMeasuredAt(), metric.getSource());
            java.time.Instant activity = max(metric == null ? null : metric.getMeasuredAt(),
                    check == null ? null : check.getSubmittedAt(), latestAlerts.get(id));
            Map<AlertStatus, Long> counts = alertCounts.getOrDefault(id, Map.of());
            List<MonitoringMetricSummary> metricSummaries = summaries.getOrDefault(id, List.of()).stream()
                    .sorted(Comparator.comparing(s -> s.metricType().name() + ":" + s.unit())).toList();
            return new MonitoringAstronaut(id, astronaut.getFullName(), astronaut.getNationality(), astronaut.getMissionName(),
                    point, check == null ? null : check.getCheckInId(), check == null ? null : check.getType().name(),
                    check == null ? null : check.getCheckInDate(), check == null ? null : check.getSubmittedAt(),
                    activity, counts.getOrDefault(AlertStatus.ACTIVE, 0L), counts.getOrDefault(AlertStatus.ACKNOWLEDGED, 0L), metricSummaries);
        }).toList();
        return new MonitoringResponse(crewId, java.time.Instant.now(), astronauts);
    }

    private TrendResponse trends(Long astronautId, String rangeName, LocalDate fromDate,
            LocalDate toDate, MetricType metricType, int page, int size) {
        validatePage(page, size);
        AnalyticsRange range = AnalyticsRange.resolve(rangeName, fromDate, toDate);
        var priorFrom = range.from().minus(range.duration());
        List<MetricAggregate> current = metricRepository.aggregateByPeriod(astronautId, range.from(), range.to(), metricType);
        List<MetricAggregate> prior = metricRepository.aggregateByPeriod(astronautId, priorFrom, range.from(), metricType);
        Map<String, MetricAggregate> priorByKey = new HashMap<>();
        prior.forEach(a -> priorByKey.put(key(a.getMetricType(), a.getUnit()), a));
        List<TrendSummary> summaries = new ArrayList<>();
        for (MetricAggregate a : current) {
            HealthMetric first = metricRepository.findFirstByAstronaut_IdAndMetricTypeAndUnitAndMeasuredAtGreaterThanEqualAndMeasuredAtLessThanOrderByMeasuredAtAscIdAsc(
                    astronautId, a.getMetricType(), a.getUnit(), range.from(), range.to()).orElseThrow();
            HealthMetric latest = metricRepository.findFirstByAstronaut_IdAndMetricTypeAndUnitAndMeasuredAtGreaterThanEqualAndMeasuredAtLessThanOrderByMeasuredAtDescIdDesc(
                    astronautId, a.getMetricType(), a.getUnit(), range.from(), range.to()).orElseThrow();
            MetricAggregate p = priorByKey.get(key(a.getMetricType(), a.getUnit()));
            BigDecimal percentage = p == null || p.getAverageValue().signum() == 0 ? null
                    : a.getAverageValue().subtract(p.getAverageValue()).multiply(BigDecimal.valueOf(100))
                        .divide(p.getAverageValue(), 4, RoundingMode.HALF_UP);
            summaries.add(new TrendSummary(a.getMetricType(), a.getUnit(), a.getMeasurementCount(),
                    scale(a.getAverageValue()), a.getMinimumValue(), a.getMaximumValue(), first.getValue(),
                    latest.getValue(), latest.getValue().subtract(first.getValue()),
                    p == null ? null : scale(p.getAverageValue()), p == null ? null : p.getMeasurementCount(), percentage));
        }
        summaries.sort(Comparator.comparing(s -> s.metricType().name() + ":" + s.unit()));
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Order.asc("measuredAt"), Sort.Order.asc("id")));
        Page<HealthMetric> historyPage = metricRepository.findHistory(
                astronautId, range.from(), range.to(), metricType, pageable);
        List<MetricPoint> history = historyPage.getContent().stream()
                .map(m -> new MetricPoint(m.getId(), m.getMetricType(), m.getValue(), m.getUnit(), m.getMeasuredAt(), m.getSource()))
                .toList();
        return new TrendResponse(astronautId, range.label(), range.from(), range.to(), summaries,
                history, page, size, historyPage.getTotalElements(), historyPage.getTotalPages());
    }

    private User currentDoctor() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof User user) || user.getRole() != UserRole.DOCTOR)
            throw new AccessDeniedException("Only doctors can access this resource");
        return user;
    }
    public static void validatePage(int page, int size) {
        if (page < 0 || size < 1 || size > 100) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "page must be non-negative and size must be between 1 and 100");
    }
    private String key(MetricType type, String unit) { return type.name() + "\u0000" + unit; }
    private BigDecimal scale(BigDecimal value) { return value == null ? null : value.setScale(Math.max(4, value.scale()), RoundingMode.HALF_UP); }
    private java.time.Instant max(java.time.Instant... instants) {
        return Arrays.stream(instants).filter(Objects::nonNull).max(Comparator.naturalOrder()).orElse(null);
    }
}
