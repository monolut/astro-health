package com.astrohealth.analytics.controller;

import com.astrohealth.analytics.dto.HealthSummaryResponse;
import com.astrohealth.analytics.service.HealthSummaryService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
public class HealthSummaryController {
    private final HealthSummaryService service;

    @GetMapping("/api/v1/astronauts/me/health-summary")
    public HealthSummaryResponse astronaut() { return service.astronaut(); }

    @GetMapping("/api/v1/doctors/me/astronauts/{astronautId}/health-summary")
    public HealthSummaryResponse doctor(@PathVariable Long astronautId) { return service.doctor(astronautId); }
}
