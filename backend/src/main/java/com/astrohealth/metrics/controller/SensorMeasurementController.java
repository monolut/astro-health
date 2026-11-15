package com.astrohealth.metrics.controller;

import com.astrohealth.metrics.dto.SensorMeasurementHistoryResponse;
import com.astrohealth.metrics.dto.SensorSyncRequest;
import com.astrohealth.metrics.dto.SensorSyncResponse;
import com.astrohealth.metrics.enums.MetricType;
import com.astrohealth.metrics.service.SensorMeasurementService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

import static org.springframework.format.annotation.DateTimeFormat.ISO.DATE;

@RestController
@RequestMapping("/api/v1/astronauts/me/sensor-measurements")
@RequiredArgsConstructor
@Validated
public class SensorMeasurementController {
    private final SensorMeasurementService sensorMeasurementService;

    @PostMapping
    @ResponseStatus(HttpStatus.ACCEPTED)
    public SensorSyncResponse synchronize(@Valid @RequestBody SensorSyncRequest request) {
        return sensorMeasurementService.synchronize(request);
    }

    @GetMapping
    public SensorMeasurementHistoryResponse history(
            @RequestParam(required = false) MetricType metricType,
            @RequestParam(required = false) @DateTimeFormat(iso = DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DATE) LocalDate to,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "100") @Min(1) @Max(100) int size) {
        return sensorMeasurementService.history(metricType, from, to, page, size);
    }
}
