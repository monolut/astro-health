
package com.astrohealth.doctor.service;

import com.astrohealth.alerts.dto.MedicalAlertResponse;
import com.astrohealth.alerts.entity.MedicalAlert;
import com.astrohealth.alerts.enums.AlertStatus;
import com.astrohealth.alerts.repository.MedicalAlertRepository;
import com.astrohealth.alerts.event.AlertEventType;
import com.astrohealth.alerts.event.AlertNotificationEvent;
import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.metrics.entity.HealthMetric;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class DoctorAlertService {

    private final MedicalAlertRepository medicalAlertRepository;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional(readOnly = true)
    public List<MedicalAlertResponse> getCrewAlerts(
            AlertStatus status
    ) {

        User doctor = getCurrentDoctor();

        String crewId = getDoctorCrewId(doctor);

        return medicalAlertRepository.findAllByCrewIdAndStatus(
                        crewId,
                        status,
                        UserRole.ASTRONAUT
                )
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public MedicalAlertResponse getAlertById(Long alertId) {

        Authentication currentAuthentication = SecurityContextHolder.getContext().getAuthentication();
        log.info("Doctor alert request entered service: authenticationPresent={}, authenticated={}, principalType={}, authorities={}",
                currentAuthentication != null,
                currentAuthentication != null && currentAuthentication.isAuthenticated(),
                currentAuthentication == null || currentAuthentication.getPrincipal() == null
                        ? "null" : currentAuthentication.getPrincipal().getClass().getName(),
                currentAuthentication == null ? "none" : currentAuthentication.getAuthorities());

        User doctor = getCurrentDoctor();

        String crewId = getDoctorCrewId(doctor);

        MedicalAlert alert = findCrewAlert(alertId, crewId);

        try {
            MedicalAlertResponse response = mapToResponse(alert);
            log.info("Doctor alert request completed: response mapped successfully");
            return response;
        } catch (RuntimeException exception) {
            log.error("Doctor alert response mapping failed: exception={}",
                    exception.getClass().getName(), exception);
            throw exception;
        }
    }

    @Transactional
    public MedicalAlertResponse acknowledgeAlert(Long alertId) {

        User doctor = getCurrentDoctor();

        String crewId = getDoctorCrewId(doctor);

        MedicalAlert alert = findCrewAlert(alertId, crewId);
        rejectSimulatedAlertMutation(alert);

        if (alert.getStatus() != AlertStatus.ACTIVE) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Only active alerts can be acknowledged"
            );
        }

        alert.setStatus(AlertStatus.ACKNOWLEDGED);
        alert.setAcknowledgedAt(Instant.now());

        MedicalAlert savedAlert =
                medicalAlertRepository.save(alert);

        eventPublisher.publishEvent(new AlertNotificationEvent(crewId,
                AlertEventType.ALERT_ACKNOWLEDGED, mapToResponse(savedAlert)));

        return mapToResponse(savedAlert);
    }

    @Transactional
    public MedicalAlertResponse resolveAlert(Long alertId) {

        User doctor = getCurrentDoctor();

        String crewId = getDoctorCrewId(doctor);

        MedicalAlert alert = findCrewAlert(alertId, crewId);
        rejectSimulatedAlertMutation(alert);

        if (alert.getStatus() == AlertStatus.RESOLVED) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Alert is already resolved"
            );
        }

        alert.setStatus(AlertStatus.RESOLVED);
        alert.setResolvedAt(Instant.now());

        MedicalAlert savedAlert =
                medicalAlertRepository.save(alert);

        eventPublisher.publishEvent(new AlertNotificationEvent(crewId,
                AlertEventType.ALERT_RESOLVED, mapToResponse(savedAlert)));

        return mapToResponse(savedAlert);
    }

    private MedicalAlert findCrewAlert(
            Long alertId,
            String crewId
    ) {

        return medicalAlertRepository.findByIdAndCrewId(
                        alertId,
                        crewId,
                        UserRole.ASTRONAUT
                )
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Alert not found"
                        )
                );
    }

    private String getDoctorCrewId(User doctor) {

        String crewId = doctor.getCrewId();

        if (crewId == null || crewId.isBlank()) {
            throw new AccessDeniedException(
                    "Doctor is not assigned to a crew"
            );
        }

        return crewId;
    }

    private User getCurrentDoctor() {

        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null
                || !authentication.isAuthenticated()
                || !(authentication.getPrincipal() instanceof User user)) {

            throw new AccessDeniedException(
                    "Authenticated user not found"
            );
        }

        if (user.getRole() != UserRole.DOCTOR) {
            throw new AccessDeniedException(
                    "Only doctors can access this resource"
            );
        }

        return user;
    }

    private MedicalAlertResponse mapToResponse(
            MedicalAlert alert
    ) {

        HealthMetric metric = alert.getHealthMetric();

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

    private void rejectSimulatedAlertMutation(MedicalAlert alert) {
        if (alert.getHealthMetric().getSource() == com.astrohealth.metrics.enums.MetricSource.SIMULATED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Simulated demonstration alerts are read-only");
        }
    }
}
