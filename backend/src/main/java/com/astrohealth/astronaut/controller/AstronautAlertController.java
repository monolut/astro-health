package com.astrohealth.astronaut.controller;

import com.astrohealth.alerts.dto.MedicalAlertResponse;
import com.astrohealth.astronaut.service.AstronautAlertService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/astronauts/me/alerts")
@RequiredArgsConstructor
@CrossOrigin("*")
public class AstronautAlertController {

    private final AstronautAlertService astronautAlertService;

    @GetMapping
    public List<MedicalAlertResponse> getMyAlerts() {
        return astronautAlertService.getMyAlerts();
    }
}
