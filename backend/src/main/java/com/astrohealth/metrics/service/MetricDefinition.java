package com.astrohealth.metrics.service;

import com.astrohealth.metrics.enums.MetricType;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;

/** Canonical units and broad data-quality bounds; these are not clinical thresholds. */
public record MetricDefinition(String unit, BigDecimal minimum, BigDecimal maximum) {
    public static MetricDefinition forType(MetricType type) {
        return switch (type) {
            case HEART_RATE, RESTING_HEART_RATE -> range("bpm", 25, 240);
            case HEART_RATE_VARIABILITY_SDNN -> range("ms", 0, 1000);
            case STEP_COUNT -> range("count", 0, 200000);
            case ACTIVE_ENERGY_BURNED -> range("kcal", 0, 50000);
            case RESPIRATORY_RATE -> range("breaths/min", 1, 100);
            case WRIST_TEMPERATURE -> range("°C", 0, 60);
            case SPO2 -> range("%", 50, 100);
            case CARDIOVASCULAR_STATUS -> range("score_1_5", 1, 5);
            case BLOOD_PRESSURE_SYSTOLIC -> range("mmHg", 50, 300);
            case BLOOD_PRESSURE_DIASTOLIC -> range("mmHg", 30, 200);
            case BODY_TEMPERATURE -> range("°C", 25, 45);
            case BLOOD_GLUCOSE -> range("mg/dL", 20, 1000);
            case BODY_WEIGHT, MUSCLE_MASS -> range("kg", 1, 300);
            case BMI -> range("kg/m²", 5, 100);
            case BONE_DENSITY -> range("g/cm²", 0.1, 3);
            case SLEEP_DURATION -> range("h", 0, 24);
            case SLEEP_QUALITY, MOOD_LEVEL, STRESS_LEVEL, FATIGUE_LEVEL, WELLBEING_LEVEL,
                    ANXIETY_LEVEL, EXERCISE_INTENSITY, PHYSICAL_ACTIVITY_LEVEL -> range("score_1_5", 1, 5);
            case SLEEP_INTERRUPTION_COUNT -> range("count", 0, 100);
            case SLEEP_SCHEDULE_DEVIATION -> range("min", 0, 1440);
            case RECOVERY_SCORE, POST_EXERCISE_RECOVERY, NUTRITION_SCORE, HYDRATION_STATUS -> range("%", 0, 100);
            case EXERCISE_DURATION -> range("min", 0, 1440);
            case WATER_INTAKE -> range("mL", 0, 20000);
            case CALORIE_INTAKE -> range("kcal", 0, 20000);
            case RADIATION_EXPOSURE -> range("mSv", 0, 100);
            case OXYGEN_CONCENTRATION, HUMIDITY -> range("%", 0, 100);
            case CO2_CONCENTRATION -> range("ppm", 0, 100000);
            case ENVIRONMENT_TEMPERATURE -> range("°C", -100, 100);
            case CABIN_PRESSURE, SUIT_PRESSURE -> range("kPa", 0, 200);
        };
    }

    public static void validate(MetricType type, BigDecimal value, String unit) {
        MetricDefinition definition = forType(type);
        if (unit == null || !definition.unit.equals(unit.trim())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    type + " must use unit " + definition.unit);
        }
        if (value == null || value.compareTo(definition.minimum) < 0 || value.compareTo(definition.maximum) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    type + " must be between " + definition.minimum.toPlainString() + " and " + definition.maximum.toPlainString() + " " + definition.unit);
        }
        if ((type == MetricType.SLEEP_INTERRUPTION_COUNT || type == MetricType.STEP_COUNT)
                && value.stripTrailingZeros().scale() > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, type + " must be a whole-number count");
        }
    }

    private static MetricDefinition range(String unit, double min, double max) {
        return new MetricDefinition(unit, BigDecimal.valueOf(min), BigDecimal.valueOf(max));
    }
}
