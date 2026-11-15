package com.astrohealth.metrics.controller;

import com.astrohealth.metrics.dto.CreateAppleWatchHeartRateRequest;
import com.astrohealth.metrics.dto.HealthMetricResponse;
import com.astrohealth.metrics.service.HealthMetricService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/astronauts/me/sensors/apple-watch")
@RequiredArgsConstructor
public class AppleWatchMetricController {

    private final HealthMetricService healthMetricService;

    @PostMapping("/heart-rate")
    @ResponseStatus(HttpStatus.CREATED)
    public HealthMetricResponse ingestHeartRate(
            @Valid @RequestBody CreateAppleWatchHeartRateRequest request
    ) {
        return healthMetricService.createAppleWatchHeartRate(request);
    }

    @GetMapping("/heart-rate/latest")
    public ResponseEntity<HealthMetricResponse> latestHeartRate() {
        return healthMetricService.getLatestAppleWatchHeartRate()
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(HttpStatus.NO_CONTENT).build());
    }
}
