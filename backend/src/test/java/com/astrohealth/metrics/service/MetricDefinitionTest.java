package com.astrohealth.metrics.service;

import com.astrohealth.metrics.enums.MetricType;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.*;

class MetricDefinitionTest {
    @Test
    void everyMetricTypeHasCanonicalUnitAndValidBounds() {
        for (MetricType type : MetricType.values()) {
            MetricDefinition definition = MetricDefinition.forType(type);
            assertNotNull(definition.unit(), type.name());
            assertTrue(definition.minimum().compareTo(definition.maximum()) < 0, type.name());
        }
    }

    @Test
    void acceptsCanonicalCardiovascularAndSleepMeasurements() {
        assertDoesNotThrow(() -> MetricDefinition.validate(MetricType.HEART_RATE, new BigDecimal("72"), "bpm"));
        assertDoesNotThrow(() -> MetricDefinition.validate(MetricType.SLEEP_QUALITY, new BigDecimal("4"), "score_1_5"));
        assertDoesNotThrow(() -> MetricDefinition.validate(MetricType.ENVIRONMENT_TEMPERATURE, new BigDecimal("-5"), "°C"));
        assertDoesNotThrow(() -> MetricDefinition.validate(MetricType.HEART_RATE_VARIABILITY_SDNN, new BigDecimal("42"), "ms"));
        assertDoesNotThrow(() -> MetricDefinition.validate(MetricType.RESPIRATORY_RATE, new BigDecimal("15"), "breaths/min"));
        assertDoesNotThrow(() -> MetricDefinition.validate(MetricType.STEP_COUNT, new BigDecimal("1200"), "count"));
    }

    @Test
    void rejectsWrongUnitsAndOutOfRangeValues() {
        ResponseStatusException unitError = assertThrows(ResponseStatusException.class,
                () -> MetricDefinition.validate(MetricType.HEART_RATE, new BigDecimal("72"), "beats"));
        assertEquals(HttpStatus.BAD_REQUEST, unitError.getStatusCode());
        assertThrows(ResponseStatusException.class,
                () -> MetricDefinition.validate(MetricType.SPO2, new BigDecimal("120"), "%"));
        assertThrows(ResponseStatusException.class,
                () -> MetricDefinition.validate(MetricType.STRESS_LEVEL, new BigDecimal("6"), "score_1_5"));
        assertThrows(ResponseStatusException.class,
                () -> MetricDefinition.validate(MetricType.SLEEP_INTERRUPTION_COUNT, new BigDecimal("1.5"), "count"));
    }
}
