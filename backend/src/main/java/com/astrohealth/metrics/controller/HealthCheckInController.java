package com.astrohealth.metrics.controller;

import com.astrohealth.metrics.dto.HealthCheckInResponse;
import com.astrohealth.metrics.dto.CreateHealthCheckInRequest;
import com.astrohealth.metrics.enums.CheckInType;
import com.astrohealth.metrics.service.HealthCheckInService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.validation.annotation.Validated;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

import static org.springframework.format.annotation.DateTimeFormat.ISO.DATE;

@RestController
@RequestMapping("/api/v1/astronauts/me/check-ins")
@RequiredArgsConstructor
@CrossOrigin("*")
@Validated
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
    public Page<HealthCheckInResponse> getMyCheckIns(
            @RequestParam(required = false)
            CheckInType type,

            @RequestParam(required = false)
            @DateTimeFormat(iso = DATE)
            LocalDate from,

            @RequestParam(required = false)
            @DateTimeFormat(iso = DATE)
            LocalDate to,

            @RequestParam(defaultValue = "0")
            @Min(0)
            int page,

            @RequestParam(defaultValue = "20")
            @Min(1)
            @Max(100)
            int size
    ) {
        return healthCheckInService.getMyCheckIns(
                type,
                from,
                to,
                page,
                size
        );
    }
}