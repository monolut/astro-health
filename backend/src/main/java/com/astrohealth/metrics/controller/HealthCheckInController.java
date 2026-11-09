
package com.astrohealth.metrics.controller;

import com.astrohealth.metrics.dto.CreateHealthCheckInRequest;
import com.astrohealth.metrics.dto.HealthCheckInResponse;
import com.astrohealth.metrics.service.HealthCheckInService;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/v1/astronauts/me/check-ins")
@RequiredArgsConstructor
@CrossOrigin("*")
public class HealthCheckInController {

    private final HealthCheckInService healthCheckInService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public HealthCheckInResponse submitCheckIn(
            @Valid @RequestBody CreateHealthCheckInRequest request
    ) {
        return healthCheckInService.submitCheckIn(request);
    }

    @GetMapping("/today")
    public List<HealthCheckInResponse> getTodayCheckIns() {
        return healthCheckInService.getTodayCheckIns();
    }

    @GetMapping
    public List<HealthCheckInResponse> getCheckInsForDate(
            @RequestParam LocalDate date
    ) {
        return healthCheckInService.getCheckInsForDate(date);
    }
}
