package com.astrohealth.alerts.service;

import com.astrohealth.alerts.dto.MedicalAlertResponse;
import com.astrohealth.alerts.entity.MedicalAlert;
import com.astrohealth.alerts.enums.AlertSeverity;
import com.astrohealth.alerts.enums.AlertStatus;
import com.astrohealth.alerts.enums.AlertType;
import com.astrohealth.alerts.event.AlertEventType;
import com.astrohealth.alerts.event.AlertNotificationEvent;
import com.astrohealth.alerts.repository.MedicalAlertRepository;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.auth.repository.UserRepository;
import com.astrohealth.metrics.entity.HealthMetric;
import com.astrohealth.metrics.enums.MetricSource;
import com.astrohealth.metrics.repository.HealthMetricRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

@Service
@RequiredArgsConstructor
@Slf4j
public class HealthAlertEngine {

    private final MedicalAlertRepository medicalAlertRepository;
    private final UserRepository userRepository;
    private final ApplicationEventPublisher eventPublisher;
    private final HealthMetricRepository healthMetricRepository;

    @Transactional
    public void analyze(HealthMetric metric) {

        if (metric == null || metric.getId() == null) {
            return;
        }

        // Lock and retrieve the actual persisted metric.
        HealthMetric lockedMetric = healthMetricRepository
                .findByIdForUpdate(metric.getId())
                .orElse(null);

        if (lockedMetric == null) {
            log.warn("Cannot analyze health metric: metric {} not found",
                    metric.getId());
            return;
        }

        // NASA research data must not trigger operational alerts.
        if (lockedMetric.getSource() != MetricSource.MANUAL) {
            return;
        }

        // Prevent duplicate alerts for the same metric.
        if (medicalAlertRepository.existsByHealthMetric_Id(
                lockedMetric.getId())) {
            return;
        }

        if (lockedMetric.getAstronaut() == null) {
            log.warn("Cannot create alert: metric {} has no astronaut",
                    lockedMetric.getId());
            return;
        }

        AlertRuleResult result = evaluate(lockedMetric);

        if (result == null) {
            return;
        }

        MedicalAlert alert = MedicalAlert.builder()
                .astronaut(lockedMetric.getAstronaut())
                .healthMetric(lockedMetric)
                .type(result.type())
                .severity(result.severity())
                .title(result.title())
                .description(result.description())
                .status(AlertStatus.ACTIVE)
                .build();

        MedicalAlert saved = medicalAlertRepository.save(alert);

        var astronautUser = userRepository.findByAstronaut_IdAndRole(
                lockedMetric.getAstronaut().getId(),
                UserRole.ASTRONAUT
        );

        if (astronautUser.isEmpty()) {
            log.warn(
                    "Alert {} persisted, but astronaut user account was not found",
                    saved.getId()
            );
            return;
        }

        String crewId = astronautUser.get().getCrewId();

        if (crewId == null || crewId.isBlank()) {
            log.warn(
                    "Alert {} persisted, but astronaut has no crew assignment",
                    saved.getId()
            );
            return;
        }

        MedicalAlertResponse response = new MedicalAlertResponse(
                saved.getId(),
                saved.getAstronaut().getId(),
                saved.getAstronaut().getFullName(),
                saved.getType(),
                saved.getSeverity(),
                saved.getTitle(),
                saved.getDescription(),
                saved.getStatus(),
                lockedMetric.getId(),
                lockedMetric.getMetricType(),
                lockedMetric.getValue(),
                lockedMetric.getUnit(),
                lockedMetric.getMeasuredAt(),
                saved.getCreatedAt(),
                saved.getAcknowledgedAt(),
                saved.getResolvedAt(),
                lockedMetric.getSource()
        );

        eventPublisher.publishEvent(
                new AlertNotificationEvent(
                        crewId,
                        AlertEventType.ALERT_CREATED,
                        response
                )
        );
    }

    private AlertRuleResult evaluate(HealthMetric metric) {

        BigDecimal value = metric.getValue();

        if (value == null) {
            return null;
        }

        return switch (metric.getMetricType()) {
            case HEART_RATE -> evaluateHeartRate(metric, value);
            case SPO2 -> evaluateSpo2(metric, value);
            case SLEEP_DURATION -> evaluateSleep(value);
            case FATIGUE_LEVEL -> evaluateFatigue(value);
            default -> null;
        };
    }

    private AlertRuleResult evaluateHeartRate(
            HealthMetric metric,
            BigDecimal value
    ) {
        if (!hasUnit(metric, "bpm")) {
            return null;
        }

        if (value.compareTo(BigDecimal.valueOf(120)) > 0) {
            return new AlertRuleResult(
                    AlertType.ELEVATED_HEART_RATE,
                    AlertSeverity.HIGH,
                    "High Heart Rate",
                    "Heart rate is above the fixed demonstration reference of 120 bpm. Verify the source and mission context; this rule is not a diagnosis."
            );
        }

        if (value.compareTo(BigDecimal.valueOf(100)) > 0) {
            return new AlertRuleResult(
                    AlertType.ELEVATED_HEART_RATE,
                    AlertSeverity.MEDIUM,
                    "Elevated Heart Rate",
                    "Heart rate is above the fixed demonstration reference of 100 bpm. This rule is not a diagnosis."
            );
        }

        return null;
    }

    private AlertRuleResult evaluateSpo2(
            HealthMetric metric,
            BigDecimal value
    ) {
        if (!hasUnit(metric, "%")) {
            return null;
        }

        if (value.compareTo(BigDecimal.valueOf(90)) < 0) {
            return new AlertRuleResult(
                    AlertType.LOW_SPO2,
                    AlertSeverity.CRITICAL,
                    "Critically Low SpO2",
                    "Oxygen saturation is below the fixed demonstration reference of 90%. Verify the measurement and follow approved mission procedures; this rule is not a diagnosis."
            );
        }

        if (value.compareTo(BigDecimal.valueOf(94)) < 0) {
            return new AlertRuleResult(
                    AlertType.LOW_SPO2,
                    AlertSeverity.HIGH,
                    "Low SpO2",
                    "Oxygen saturation is below the fixed demonstration reference of 94%. This rule is not a diagnosis."
            );
        }

        return null;
    }

    private AlertRuleResult evaluateSleep(BigDecimal value) {

        if (value.compareTo(BigDecimal.valueOf(6)) < 0
                && value.compareTo(BigDecimal.ZERO) >= 0) {

            return new AlertRuleResult(
                    AlertType.SLEEP_DEFICIT,
                    AlertSeverity.MEDIUM,
                    "Sleep Deficit",
                    "Recorded sleep duration is below the fixed demonstration reference of 6 hours. This rule is not a diagnosis."
            );
        }

        return null;
    }

    private AlertRuleResult evaluateFatigue(BigDecimal value) {

        // The stored scale is 1–5. This demonstration workflow rule is not
        // a clinically validated cutoff.
        if (value.compareTo(BigDecimal.valueOf(4)) >= 0
                && value.compareTo(BigDecimal.valueOf(5)) <= 0) {

            return new AlertRuleResult(
                    AlertType.HIGH_FATIGUE,
                    AlertSeverity.HIGH,
                    "High Self-Reported Fatigue",
                    "Self-reported fatigue is at or above the configured demonstration reference of 4/5. Review mission context; this is not a diagnosis."
            );
        }

        return null;
    }

    private boolean hasUnit(HealthMetric metric, String expected) {
        return metric.getUnit() != null
                && metric.getUnit().trim().equalsIgnoreCase(expected);
    }

    private record AlertRuleResult(
            AlertType type,
            AlertSeverity severity,
            String title,
            String description
    ) {
    }
}
