
package com.astrohealth.metrics.dto;

import com.astrohealth.metrics.enums.CheckInType;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Pattern;

import java.time.LocalDate;
import java.util.List;

public record CreateHealthCheckInRequest(

        @NotNull(message = "Check-in type is required")
        CheckInType type,

        @NotNull(message = "Check-in date is required")
        LocalDate date,

        @NotNull(message = "Metrics field is required")
        List<@Valid CheckInMetricRequest> metrics,

        @Pattern(regexp = "(?i)^(None|Mild|Moderate|Severe)$") @Size(max = 30) String symptomSeverity,

        @Size(max = 2000) String reportedSymptoms,

        @Size(max = 2000) String observations

) {
}
