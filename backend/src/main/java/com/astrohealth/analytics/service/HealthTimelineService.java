package com.astrohealth.analytics.service;

import com.astrohealth.analytics.dto.*;
import com.astrohealth.alerts.entity.MedicalAlert;
import com.astrohealth.alerts.repository.MedicalAlertRepository;
import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.metrics.entity.*;
import com.astrohealth.metrics.enums.*;
import com.astrohealth.metrics.repository.*;
import com.astrohealth.metrics.service.HealthMetricService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.time.*;
import java.util.*;

@Service @RequiredArgsConstructor
public class HealthTimelineService {
    private final HealthMetricService healthMetricService;
    private final HealthAnalyticsService analytics;
    private final HealthMetricRepository metricRepository;
    private final HealthCheckInRepository checkInRepository;
    private final MedicalAlertRepository alertRepository;

    @Transactional(readOnly = true)
    public TimelineResponse astronaut(LocalDate from, LocalDate to, String eventType, int page, int size) {
        Astronaut a = healthMetricService.getCurrentAstronaut();
        return timeline(a.getId(), from, to, eventType, page, size);
    }
    @Transactional(readOnly = true)
    public TimelineResponse doctor(Long astronautId, LocalDate from, LocalDate to, String eventType, int page, int size) {
        analytics.authorizeDoctorAstronaut(astronautId);
        return timeline(astronautId, from, to, eventType, page, size);
    }
    private TimelineResponse timeline(Long astronautId, LocalDate from, LocalDate to,
            String eventType, int page, int size) {
        HealthAnalyticsService.validatePage(page, size);
        if (page > 10000) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "page is too large");
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        LocalDate end = to == null ? today : to;
        LocalDate start = from == null ? end.minusDays(29) : from;
        if (start.isAfter(end)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "from must be before or equal to to");
        if (start.plusDays(365).isBefore(end)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "date range cannot exceed 366 days");
        Set<String> types = Set.of("MORNING_CHECK_IN", "AFTERNOON_CHECK_IN", "EVENING_CHECK_IN", "QUICK_UPDATE", "MEDICAL_ALERT");
        if (eventType != null && !types.contains(eventType)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported eventType");
        Instant fromInstant = start.atStartOfDay(ZoneOffset.UTC).toInstant();
        Instant toInstant = end.plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant();
        if ((long) page * size > 10000) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "requested timeline page is too deep");
        int limit = Math.multiplyExact(page + 1, size);
        Pageable checkPage = PageRequest.of(0, limit, Sort.by(Sort.Order.desc("submittedAt"), Sort.Order.desc("id")));
        Pageable quickPage = PageRequest.of(0, limit, Sort.by(Sort.Order.desc("measuredAt"), Sort.Order.desc("id")));
        Pageable alertPage = PageRequest.of(0, limit, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id")));
        List<TimelineItem> merged = new ArrayList<>();
        long checkCount = 0, quickCount = 0, alertCount = 0;
        if (selected(eventType, "MORNING_CHECK_IN", "AFTERNOON_CHECK_IN", "EVENING_CHECK_IN")) {
            var checks = eventType == null
                    ? checkInRepository.findAllByAstronaut_IdAndCheckInDateGreaterThanEqualAndCheckInDateLessThan(astronautId, start, end.plusDays(1), checkPage)
                    : checkInRepository.findAllByAstronaut_IdAndTypeAndCheckInDateGreaterThanEqualAndCheckInDateLessThan(astronautId, CheckInType.valueOf(eventType.replace("_CHECK_IN", "")), start, end.plusDays(1), checkPage);
            checkCount = eventType == null
                    ? checkInRepository.countByAstronaut_IdAndCheckInDateGreaterThanEqualAndCheckInDateLessThan(astronautId, start, end.plusDays(1))
                    : checkInRepository.countByAstronaut_IdAndTypeAndCheckInDateGreaterThanEqualAndCheckInDateLessThan(astronautId, CheckInType.valueOf(eventType.replace("_CHECK_IN", "")), start, end.plusDays(1));
            List<HealthCheckIn> selectedChecks = checks.getContent().stream()
                    .filter(c -> eventType == null || eventType.equals(c.getType().name() + "_CHECK_IN")).toList();
            Map<Long, List<TimelineMetric>> metricsByCheckIn = selectedChecks.isEmpty() ? Map.of()
                    : metricRepository.findAllByCheckIn_IdIn(selectedChecks.stream().map(HealthCheckIn::getId).toList())
                        .stream().collect(java.util.stream.Collectors.groupingBy(m -> m.getCheckIn().getId(),
                            java.util.stream.Collectors.mapping(m -> new TimelineMetric(m.getId(), m.getMetricType(), m.getValue(), m.getUnit(), m.getSource()), java.util.stream.Collectors.toList())));
            selectedChecks.stream().map(c -> checkInItem(c, metricsByCheckIn.getOrDefault(c.getId(), List.of()))).forEach(merged::add);
        }
        if (selected(eventType, "QUICK_UPDATE")) {
            var quicks = metricRepository.findAllByAstronaut_IdAndCheckInIsNullAndSourceAndMeasuredAtGreaterThanEqualAndMeasuredAtLessThan(
                    astronautId, MetricSource.MANUAL, fromInstant, toInstant, quickPage);
            quickCount = metricRepository.countByAstronaut_IdAndCheckInIsNullAndSourceAndMeasuredAtGreaterThanEqualAndMeasuredAtLessThan(astronautId, MetricSource.MANUAL, fromInstant, toInstant);
            quicks.getContent().stream().filter(m -> m.getSource() == MetricSource.MANUAL)
                    .map(this::quickItem).forEach(merged::add);
        }
        if (selected(eventType, "MEDICAL_ALERT")) {
            var alerts = alertRepository.findAllByAstronaut_IdAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(astronautId, fromInstant, toInstant, alertPage);
            alertCount = alertRepository.countByAstronaut_IdAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(astronautId, fromInstant, toInstant);
            alerts.stream().map(this::alertItem).forEach(merged::add);
        }
        merged.sort(Comparator.comparing(TimelineItem::timestamp).reversed()
                .thenComparing(TimelineItem::eventType).thenComparing(TimelineItem::eventId, Comparator.reverseOrder()));
        long total = checkCount + quickCount + alertCount;
        int startIndex = Math.min(merged.size(), page * size);
        int endIndex = Math.min(merged.size(), startIndex + size);
        List<TimelineItem> slice = merged.subList(startIndex, endIndex);
        return new TimelineResponse(astronautId, fromInstant, toInstant, List.copyOf(slice), page, size,
                total, (int) Math.ceil((double) total / size));
    }
    private boolean selected(String requested, String... candidates) {
        if (requested == null) return true;
        for (String c : candidates) if (requested.equals(c)) return true;
        return false;
    }
    private TimelineItem checkInItem(HealthCheckIn c, List<TimelineMetric> metrics) {
        String event = c.getType().name() + "_CHECK_IN";
        return new TimelineItem(event, c.getId(), c.getSubmittedAt(), c.getType(), c.getCheckInDate(), metrics, null,
                c.getSymptomSeverity(), c.getReportedSymptoms(), c.getObservations());
    }
    private TimelineItem quickItem(HealthMetric m) {
        return new TimelineItem("QUICK_UPDATE", m.getId(), m.getMeasuredAt(), null, null,
                List.of(new TimelineMetric(m.getId(), m.getMetricType(), m.getValue(), m.getUnit(), m.getSource())), null,
                null, null, null);
    }
    private TimelineItem alertItem(MedicalAlert a) {
        HealthMetric m = a.getHealthMetric();
        TimelineMetric metric = new TimelineMetric(m.getId(), m.getMetricType(), m.getValue(), m.getUnit(), m.getSource());
        TimelineAlert alert = new TimelineAlert(a.getType(), a.getSeverity(), a.getStatus(), a.getTitle(), a.getDescription());
        return new TimelineItem("MEDICAL_ALERT", a.getId(), a.getCreatedAt(), null, null, List.of(metric), alert,
                null, null, null);
    }
}
