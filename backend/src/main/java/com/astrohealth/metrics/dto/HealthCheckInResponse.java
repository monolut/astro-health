
package com.astrohealth.metrics.dto;

import com.astrohealth.metrics.enums.CheckInType;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record HealthCheckInResponse(

        Long id,

        Long astronautId,

        CheckInType type,

        LocalDate date,

        Instant submittedAt,

        String symptomSeverity,

        String reportedSymptoms,

        String observations,

        List<HealthMetricResponse> metrics

) {
}
