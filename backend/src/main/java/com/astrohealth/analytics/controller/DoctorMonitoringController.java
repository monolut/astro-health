package com.astrohealth.analytics.controller;

import com.astrohealth.analytics.dto.MonitoringResponse;
import com.astrohealth.analytics.service.HealthAnalyticsService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@CrossOrigin("*")
public class DoctorMonitoringController {
    private final HealthAnalyticsService analytics;
    @GetMapping("/api/v1/doctors/me/monitoring")
    public MonitoringResponse getMonitoring() { return analytics.monitoring(); }
}
