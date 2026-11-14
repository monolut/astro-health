package com.astrohealth.analytics.controller;

import com.astrohealth.analytics.dto.TrendResponse;
import com.astrohealth.analytics.service.HealthAnalyticsService;
import com.astrohealth.metrics.enums.MetricType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;

@RestController
@Validated @RequiredArgsConstructor
@CrossOrigin("*")
public class HealthTrendsController {
    private final HealthAnalyticsService analytics;
    @GetMapping("/api/v1/astronauts/me/health-trends")
    public TrendResponse astronaut(@RequestParam(defaultValue="7d") String range,
            @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required=false) MetricType metricType,
            @RequestParam(defaultValue="0") @Min(0) int page,
            @RequestParam(defaultValue="50") @Min(1) @Max(100) int size) {
        return analytics.astronautTrends(range, from, to, metricType, page, size);
    }
    @GetMapping("/api/v1/doctors/me/astronauts/{astronautId}/health-trends")
    public TrendResponse doctor(@PathVariable Long astronautId,
            @RequestParam(defaultValue="7d") String range,
            @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required=false) MetricType metricType,
            @RequestParam(defaultValue="0") @Min(0) int page,
            @RequestParam(defaultValue="50") @Min(1) @Max(100) int size) {
        return analytics.doctorTrends(astronautId, range, from, to, metricType, page, size);
    }
}
