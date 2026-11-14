package com.astrohealth.astronaut.service;

import com.astrohealth.alerts.dto.MedicalAlertResponse;
import com.astrohealth.alerts.entity.MedicalAlert;
import com.astrohealth.alerts.repository.MedicalAlertRepository;
import com.astrohealth.metrics.service.HealthMetricService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class AstronautAlertService {

    private final HealthMetricService healthMetricService;
    private final MedicalAlertRepository medicalAlertRepository;

    @Transactional(readOnly = true)
    public List<MedicalAlertResponse> getMyAlerts() {
        Long astronautId = healthMetricService.getCurrentAstronaut().getId();
        return medicalAlertRepository.findAllByAstronaut_IdOrderByCreatedAtDesc(astronautId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    private MedicalAlertResponse toResponse(MedicalAlert alert) {
        var metric = alert.getHealthMetric();
        return new MedicalAlertResponse(
                alert.getId(),
                alert.getAstronaut().getId(),
                alert.getAstronaut().getFullName(),
                alert.getType(),
                alert.getSeverity(),
                alert.getTitle(),
                alert.getDescription(),
                alert.getStatus(),
                metric.getId(),
                metric.getMetricType(),
                metric.getValue(),
                metric.getUnit(),
                metric.getMeasuredAt(),
                alert.getCreatedAt(),
                alert.getAcknowledgedAt(),
                alert.getResolvedAt(),
                metric.getSource()
        );
    }
}
