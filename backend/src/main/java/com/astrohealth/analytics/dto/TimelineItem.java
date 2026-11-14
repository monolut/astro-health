package com.astrohealth.analytics.dto;

import com.astrohealth.metrics.enums.CheckInType;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record TimelineItem(String eventType, Long eventId, Instant timestamp,
        CheckInType checkInType, LocalDate checkInDate,
        List<TimelineMetric> metrics, TimelineAlert alert,
        String symptomSeverity, String reportedSymptoms, String observations) {}
