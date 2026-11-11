
package com.astrohealth.metrics.controller;

import com.astrohealth.metrics.dto.HealthMetricResponse;
import com.astrohealth.metrics.service.HealthMetricService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/astronauts/me/metrics")
@RequiredArgsConstructor
@CrossOrigin("*")
public class HealthMetricController {

    private final HealthMetricService healthMetricService;

    @GetMapping
    public List<HealthMetricResponse> getMyMetrics() {
        return healthMetricService.getMyMetrics();
    }
}
