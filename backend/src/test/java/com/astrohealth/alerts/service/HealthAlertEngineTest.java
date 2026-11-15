package com.astrohealth.alerts.service;

import com.astrohealth.alerts.entity.MedicalAlert;
import com.astrohealth.alerts.enums.AlertSeverity;
import com.astrohealth.alerts.repository.MedicalAlertRepository;
import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.auth.entity.User;
import com.astrohealth.auth.entity.UserRole;
import com.astrohealth.auth.repository.UserRepository;
import com.astrohealth.metrics.entity.HealthMetric;
import com.astrohealth.metrics.enums.MetricSource;
import com.astrohealth.metrics.enums.MetricType;
import com.astrohealth.metrics.repository.HealthMetricRepository;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationEventPublisher;

import java.math.BigDecimal;
import java.util.Optional;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class HealthAlertEngineTest {
    @Test
    void fatigueOnConfiguredOneToFiveScaleCreatesAnInformationalAlert() {
        MedicalAlertRepository alerts = mock(MedicalAlertRepository.class);
        HealthMetricRepository metrics = mock(HealthMetricRepository.class);
        UserRepository users = mock(UserRepository.class);
        ApplicationEventPublisher events = mock(ApplicationEventPublisher.class);
        Astronaut astronaut = Astronaut.builder().id(44L).fullName("Demo astronaut").build();
        HealthMetric metric = HealthMetric.builder().id(91L).astronaut(astronaut)
                .metricType(MetricType.FATIGUE_LEVEL).value(new BigDecimal("4.5"))
                .unit("score_1_5").source(MetricSource.MANUAL).build();
        when(metrics.findByIdForUpdate(91L)).thenReturn(Optional.of(metric));
        when(alerts.existsByHealthMetric_Id(91L)).thenReturn(false);
        when(alerts.save(any(MedicalAlert.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(users.findByAstronaut_IdAndRole(44L, UserRole.ASTRONAUT)).thenReturn(Optional.of(
                User.builder().crewId("TEST-CREW").role(UserRole.ASTRONAUT).astronaut(astronaut).build()));

        new HealthAlertEngine(alerts, users, events, metrics).analyze(metric);

        verify(alerts).save(argThat(alert -> alert.getSeverity() == AlertSeverity.HIGH
                && alert.getDescription().contains("4/5")
                && alert.getDescription().contains("not a diagnosis")));
        verify(events).publishEvent(any(Object.class));
    }
}
