
package com.astrohealth.doctor.controller;

import com.astrohealth.doctor.service.DoctorMetricsService;
import com.astrohealth.metrics.dto.HealthMetricResponse;
import com.astrohealth.metrics.enums.MetricSource;
import com.astrohealth.metrics.enums.MetricType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/v1/doctor/astronauts")
@RequiredArgsConstructor
@Validated
@CrossOrigin("*")
public class DoctorMetricsController {

    private final DoctorMetricsService doctorMetricsService;

    @GetMapping("/{astronautId}/metrics")
    public Page<HealthMetricResponse> getAstronautMetrics(
            @PathVariable Long astronautId,

            @RequestParam(required = false)
            MetricType metricType,

            @RequestParam(required = false)
            MetricSource source,

            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate from,

            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate to,

            @RequestParam(defaultValue = "0")
            @Min(0)
            int page,

            @RequestParam(defaultValue = "20")
            @Min(1)
            @Max(100)
            int size
    ) {
        return doctorMetricsService.getAstronautMetrics(
                astronautId,
                metricType,
                source,
                from,
                to,
                page,
                size
        );
    }
}
