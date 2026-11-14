
package com.astrohealth.alerts.dto;

import com.astrohealth.alerts.enums.AlertSeverity;
import com.astrohealth.alerts.enums.AlertStatus;
import com.astrohealth.alerts.enums.AlertType;
import com.astrohealth.metrics.enums.MetricType;
import com.astrohealth.metrics.enums.MetricSource;

import java.math.BigDecimal;
import java.time.Instant;

public record MedicalAlertResponse(

        Long id,

        Long astronautId,

        String astronautName,

        AlertType type,

        AlertSeverity severity,

        String title,

        String description,

        AlertStatus status,

        Long healthMetricId,

        MetricType metricType,

        BigDecimal metricValue,

        String metricUnit,

        Instant measuredAt,

        Instant createdAt,

        Instant acknowledgedAt,

        Instant resolvedAt,

        MetricSource source

) {
}
