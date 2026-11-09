package com.astrohealth.metrics.controller;

import com.astrohealth.metrics.dto.CreateQuickUpdateRequest;
import com.astrohealth.metrics.dto.HealthMetricResponse;
import com.astrohealth.metrics.service.HealthMetricService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/v1/astronauts/{astronautId}/quick-updates")
@RequiredArgsConstructor
@CrossOrigin("*")
public class QuickUpdateController {

    private final HealthMetricService healthMetricService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public HealthMetricResponse createQuickUpdate(
            @PathVariable Long astronautId,
            @Valid @RequestBody CreateQuickUpdateRequest request
    ) {
        return healthMetricService.createQuickUpdate(
                astronautId,
                request
        );
    }

    @GetMapping
    public List<HealthMetricResponse> getQuickUpdates(
            @PathVariable Long astronautId,

            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
            Instant from,

            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
            Instant to
    ) {
        if (from == null && to == null) {
            return healthMetricService.getQuickUpdates(astronautId);
        }

        return healthMetricService.getQuickUpdates(
                astronautId,
                from,
                to
        );
    }
}