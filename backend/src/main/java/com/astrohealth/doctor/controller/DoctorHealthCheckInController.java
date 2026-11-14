package com.astrohealth.doctor.controller;

import com.astrohealth.analytics.service.HealthAnalyticsService;
import com.astrohealth.metrics.dto.HealthCheckInResponse;
import com.astrohealth.metrics.service.HealthCheckInService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/doctors/me/astronauts/{astronautId}/check-ins")
@RequiredArgsConstructor
public class DoctorHealthCheckInController {
    private final HealthAnalyticsService analytics;
    private final HealthCheckInService checkIns;

    @GetMapping
    public List<HealthCheckInResponse> history(@PathVariable Long astronautId) {
        analytics.authorizeDoctorAstronaut(astronautId);
        return checkIns.getAstronautCheckIns(astronautId);
    }
}
