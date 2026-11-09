package com.astrohealth.metrics.controller;

import com.astrohealth.metrics.dto.CreateHealthMetricRequest;
import com.astrohealth.metrics.dto.HealthMetricResponse;
import com.astrohealth.metrics.service.HealthMetricService;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/astronauts/{astronautId}/metrics")
@RequiredArgsConstructor
@CrossOrigin("*")
public class HealthMetricController {

    private final HealthMetricService healthMetricService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public HealthMetricResponse createMetric(
            @PathVariable Long astronautId,
            @Valid @RequestBody CreateHealthMetricRequest request
    ) {
        return healthMetricService.createMetric(astronautId, request);
    }

    @GetMapping
    public List<HealthMetricResponse> getMetrics(
            @PathVariable Long astronautId
    ) {
        return healthMetricService.getAstronautMetrics(astronautId);
    }
}