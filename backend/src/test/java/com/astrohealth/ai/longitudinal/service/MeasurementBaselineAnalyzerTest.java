package com.astrohealth.ai.longitudinal.service;

import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class MeasurementBaselineAnalyzerTest {
    private static final Instant RECENT_FROM = Instant.parse("2026-11-01T00:00:00Z");
    private static final Instant RECENT_TO = Instant.parse("2026-12-01T00:00:00Z");

    @Test void doesNotEstablishPersonalBaselineBelowConfiguredSampleMinimum() {
        var records = List.of(
                item("2026-10-01T12:00:00Z", "100", "MANUAL"),
                item("2026-10-12T12:00:00Z", "110", "MANUAL"),
                item("2026-11-10T12:00:00Z", "120", "MANUAL"));

        var result = MeasurementBaselineAnalyzer.compare(records, RECENT_FROM, RECENT_TO, 5).getFirst();

        assertEquals("INSUFFICIENT_PERSONAL_BASELINE", result.classification());
        assertNull(result.personalBaselineAverage());
        assertEquals(1, result.recentSampleCount());
    }

    @Test void comparesRecentValuesOnlyWithTheSameAstronautsComparablePriorPeriod() {
        List<MeasurementBaselineAnalyzer.Observation> records = new ArrayList<>();
        for (int day = 2; day <= 7; day++) records.add(item(String.format("2026-10-%02dT12:00:00Z", day), "100", "MANUAL"));
        records.add(item("2026-11-10T12:00:00Z", "120", "SENSOR"));
        records.add(item("2026-11-11T12:00:00Z", "130", "SIMULATED"));

        var result = MeasurementBaselineAnalyzer.compare(records, RECENT_FROM, RECENT_TO, 5).getFirst();

        assertEquals("DESCRIPTIVE_COMPARISON_AVAILABLE", result.classification());
        assertEquals(new BigDecimal("100.0000"), result.personalBaselineAverage());
        assertEquals(new BigDecimal("120.0000"), result.recentAverage());
        assertEquals(1, result.recentSampleCount());
        assertEquals(6, result.baselineSampleCount());
    }

    private MeasurementBaselineAnalyzer.Observation item(String at, String value, String source) {
        return new MeasurementBaselineAnalyzer.Observation("HEART_RATE", "bpm",
                Instant.parse(at), new BigDecimal(value), source);
    }
}
