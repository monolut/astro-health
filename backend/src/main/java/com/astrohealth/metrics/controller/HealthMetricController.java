
package com.astrohealth.metrics.controller;

import com.astrohealth.metrics.dto.HealthMetricResponse;
import com.astrohealth.metrics.enums.MetricSource;
import com.astrohealth.metrics.enums.MetricType;
import com.astrohealth.metrics.service.HealthMetricService;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

import static org.springframework.format.annotation.DateTimeFormat.ISO.DATE;

@RestController
@RequestMapping("/api/v1/astronauts/me/metrics")
@RequiredArgsConstructor
@CrossOrigin("*")
@Validated
public class HealthMetricController {

    private final HealthMetricService healthMetricService;

    @GetMapping
    public Page<HealthMetricResponse> getMyMetrics(
            @RequestParam(required = false) MetricType metricType,
            @RequestParam(required = false) MetricSource source,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DATE) LocalDate from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DATE) LocalDate to,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size
    ) {
        return healthMetricService.getMyMetrics(
                metricType,
                source,
                from,
                to,
                page,
                size
        );
    }
}
