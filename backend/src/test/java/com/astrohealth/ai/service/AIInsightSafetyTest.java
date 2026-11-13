package com.astrohealth.ai.service;

import com.astrohealth.alerts.enums.AlertSeverity;
import com.astrohealth.alerts.enums.AlertStatus;
import com.astrohealth.alerts.repository.MedicalAlertRepository;
import com.astrohealth.astronaut.entity.Astronaut;
import com.astrohealth.metrics.entity.HealthMetric;
import com.astrohealth.metrics.repository.HealthMetricRepository;
import com.astrohealth.metrics.service.HealthMetricService;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class AIInsightSafetyTest {
    @Test
    void criticalActiveOrAcknowledgedAlertBlocksBeforeAnyProviderCall() {
        HealthMetricRepository metrics = mock(HealthMetricRepository.class);
        HealthMetricService metricService = mock(HealthMetricService.class);
        MedicalAlertRepository alerts = mock(MedicalAlertRepository.class);
        AIModelRouter router = mock(AIModelRouter.class);
        Astronaut astronaut = Astronaut.builder().id(7L).build();
        when(metricService.getCurrentAstronaut()).thenReturn(astronaut);
        when(metrics.findByIdAndAstronautId(31L, 7L)).thenReturn(Optional.of(HealthMetric.builder().id(31L).build()));
        when(alerts.existsByHealthMetric_IdAndSeverityAndStatusIn(31L, AlertSeverity.CRITICAL,
                List.of(AlertStatus.ACTIVE, AlertStatus.ACKNOWLEDGED))).thenReturn(true);
        AIInsightService service = new AIInsightService(metrics, metricService, router, JsonMapper.builder().build(), alerts);

        AIInsightBlockedException error = assertThrows(AIInsightBlockedException.class, () -> service.generateInsight(31L));
        assertTrue(error.getMessage().contains("active critical medical alert"));
        verifyNoInteractions(router);
    }

    @Test
    void alertLookupFailureFailsClosedBeforeAnyProviderCall() {
        HealthMetricRepository metrics = mock(HealthMetricRepository.class);
        HealthMetricService metricService = mock(HealthMetricService.class);
        MedicalAlertRepository alerts = mock(MedicalAlertRepository.class);
        AIModelRouter router = mock(AIModelRouter.class);
        when(metricService.getCurrentAstronaut()).thenReturn(Astronaut.builder().id(7L).build());
        when(metrics.findByIdAndAstronautId(31L, 7L)).thenReturn(Optional.of(HealthMetric.builder().id(31L).build()));
        when(alerts.existsByHealthMetric_IdAndSeverityAndStatusIn(anyLong(), any(), anyList()))
                .thenThrow(new IllegalStateException("database unavailable"));
        AIInsightService service = new AIInsightService(metrics, metricService, router, JsonMapper.builder().build(), alerts);

        ResponseStatusException error = assertThrows(ResponseStatusException.class, () -> service.generateInsight(31L));
        assertEquals(500, error.getStatusCode().value());
        verifyNoInteractions(router);
    }
}
