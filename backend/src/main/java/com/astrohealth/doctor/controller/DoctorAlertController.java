
package com.astrohealth.doctor.controller;

import com.astrohealth.alerts.dto.MedicalAlertResponse;
import com.astrohealth.alerts.enums.AlertStatus;
import com.astrohealth.doctor.service.DoctorAlertService;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/doctor/alerts")
@RequiredArgsConstructor
@CrossOrigin("*")
public class DoctorAlertController {

    private static final Logger log = LoggerFactory.getLogger(DoctorAlertController.class);

    private final DoctorAlertService doctorAlertService;

    @GetMapping
    public List<MedicalAlertResponse> getCrewAlerts(
            @RequestParam(required = false)
            AlertStatus status
    ) {
        return doctorAlertService.getCrewAlerts(status);
    }

    @GetMapping("/active")
    public List<MedicalAlertResponse> getActiveAlerts() {

        return doctorAlertService.getCrewAlerts(
                AlertStatus.ACTIVE
        );
    }

    @GetMapping("/{alertId}")
    public MedicalAlertResponse getAlertById(
            @PathVariable Long alertId,
            HttpServletRequest request
    ) {
        try {
            return doctorAlertService.getAlertById(alertId);
        } catch (RuntimeException exception) {
            log.error("Doctor alert controller failed: uri={}, exception={}",
                    request.getRequestURI(), exception.getClass().getName(), exception);
            throw exception;
        }
    }

    @PatchMapping("/{alertId}/acknowledge")
    public MedicalAlertResponse acknowledgeAlert(
            @PathVariable Long alertId
    ) {
        return doctorAlertService.acknowledgeAlert(alertId);
    }

    @PatchMapping("/{alertId}/resolve")
    public MedicalAlertResponse resolveAlert(
            @PathVariable Long alertId
    ) {
        return doctorAlertService.resolveAlert(alertId);
    }
}
