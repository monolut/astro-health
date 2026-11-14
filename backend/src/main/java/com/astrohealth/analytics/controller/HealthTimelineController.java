package com.astrohealth.analytics.controller;

import com.astrohealth.analytics.dto.TimelineResponse;
import com.astrohealth.analytics.service.HealthTimelineService;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDate;

@RestController
@Validated @RequiredArgsConstructor
@CrossOrigin("*")
public class HealthTimelineController {
    private final HealthTimelineService service;
    @GetMapping("/api/v1/astronauts/me/health-timeline")
    public TimelineResponse astronaut(
            @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required=false) String eventType,
            @RequestParam(defaultValue="0") @Min(0) int page,
            @RequestParam(defaultValue="50") @Min(1) @Max(100) int size) {
        return service.astronaut(from, to, eventType, page, size);
    }
    @GetMapping("/api/v1/doctors/me/astronauts/{astronautId}/health-timeline")
    public TimelineResponse doctor(@PathVariable Long astronautId,
            @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required=false) @DateTimeFormat(iso=DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required=false) String eventType,
            @RequestParam(defaultValue="0") @Min(0) int page,
            @RequestParam(defaultValue="50") @Min(1) @Max(100) int size) {
        return service.doctor(astronautId, from, to, eventType, page, size);
    }
}
