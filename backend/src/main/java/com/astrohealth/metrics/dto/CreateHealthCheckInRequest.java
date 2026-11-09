
package com.astrohealth.metrics.dto;

import com.astrohealth.metrics.enums.CheckInType;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;
import java.util.List;

public record CreateHealthCheckInRequest(

        @NotNull(message = "Check-in type is required")
        CheckInType type,

        @NotNull(message = "Check-in date is required")
        LocalDate date,

        @NotEmpty(message = "At least one metric is required")
        List<@Valid CheckInMetricRequest> metrics

) {
}
