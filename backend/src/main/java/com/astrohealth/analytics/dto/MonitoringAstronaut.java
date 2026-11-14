package com.astrohealth.analytics.dto;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
public record MonitoringAstronaut(Long astronautId, String fullName, String nationality,
        String missionName, MetricPoint latestMeasurement, Long latestCheckInId,
        String latestCheckInType, LocalDate latestCheckInDate, Instant latestCheckInAt,
        Instant lastActivityAt, long activeAlertCount, long acknowledgedAlertCount,
        List<MonitoringMetricSummary> metricSummaries) {}
