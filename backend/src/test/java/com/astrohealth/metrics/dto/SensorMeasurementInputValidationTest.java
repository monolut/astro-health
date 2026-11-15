package com.astrohealth.metrics.dto;

import com.astrohealth.metrics.enums.MetricType;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertTrue;

class SensorMeasurementInputValidationTest {
    private static Validator validator;
    private static AutoCloseable validationFactory;

    @BeforeAll
    static void createValidator() {
        var factory = Validation.buildDefaultValidatorFactory();
        validationFactory = factory::close;
        validator = factory.getValidator();
    }

    @AfterAll
    static void closeValidator() throws Exception {
        validationFactory.close();
    }

    @Test
    void acceptsHealthKitRepeatingDurationDecimal() {
        var input = new SensorMeasurementInput("healthkit:SLEEP_DURATION:sample",
                MetricType.SLEEP_DURATION, new BigDecimal("0.0002777777777777778"), "h",
                Instant.parse("2026-11-15T08:14:22Z"), "Apple Watch");

        assertTrue(validator.validate(input).isEmpty());
    }

    @Test
    void rejectsValuesBeyondStorageScaleAndIntegerPrecision() {
        var excessiveScale = input(new BigDecimal("0.1234567890123456789012345"));
        var excessiveIntegerDigits = input(new BigDecimal("100000000"));

        assertTrue(validator.validate(excessiveScale).stream()
                .anyMatch(error -> error.getPropertyPath().toString().equals("value")));
        assertTrue(validator.validate(excessiveIntegerDigits).stream()
                .anyMatch(error -> error.getPropertyPath().toString().equals("value")));
    }

    private SensorMeasurementInput input(BigDecimal value) {
        return new SensorMeasurementInput("healthkit:SLEEP_DURATION:sample", MetricType.SLEEP_DURATION,
                value, "h", Instant.parse("2026-11-15T08:14:22Z"), "Apple Watch");
    }
}
