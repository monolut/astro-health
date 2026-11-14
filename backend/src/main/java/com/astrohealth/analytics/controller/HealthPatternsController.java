package com.astrohealth.analytics.controller;
import com.astrohealth.analytics.dto.HealthPatternsResponse;
import com.astrohealth.analytics.service.HealthPatternService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
@RestController
@RequiredArgsConstructor
@CrossOrigin("*")
public class HealthPatternsController {
    private final HealthPatternService service;
    @GetMapping("/api/v1/astronauts/me/health-patterns")
    public HealthPatternsResponse astronaut() { return service.astronaut(); }
    @GetMapping("/api/v1/doctors/me/astronauts/{astronautId}/health-patterns")
    public HealthPatternsResponse doctor(@PathVariable Long astronautId) { return service.doctor(astronautId); }
}
