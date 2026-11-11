
package com.astrohealth.doctor.controller;

import com.astrohealth.doctor.service.DoctorMetricsService;
import com.astrohealth.metrics.dto.HealthMetricResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/doctor/astronauts")
@RequiredArgsConstructor
public class DoctorMetricsController {

    private final DoctorMetricsService doctorMetricsService;

    @GetMapping("/{astronautId}/metrics")
    public List<HealthMetricResponse> getAstronautMetrics(
            @PathVariable Long astronautId
    ) {
        return doctorMetricsService.getAstronautMetrics(astronautId);
    }
}
