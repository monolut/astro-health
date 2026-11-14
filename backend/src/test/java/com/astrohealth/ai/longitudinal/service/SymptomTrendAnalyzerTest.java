package com.astrohealth.ai.longitudinal.service;

import org.junit.jupiter.api.Test;
import java.time.Instant;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class SymptomTrendAnalyzerTest {
    private static Instant at(int day) { return Instant.parse("2026-10-" + String.format("%02d", day) + "T12:00:00Z"); }

    @Test void repeatedReportsAreClassifiedAsRecurrentWithoutSeverity() {
        var result = SymptomTrendAnalyzer.analyze("headache", List.of(
                new SymptomTrendAnalyzer.Observation(at(1), null),
                new SymptomTrendAnalyzer.Observation(at(2), null),
                new SymptomTrendAnalyzer.Observation(at(3), null)));
        assertEquals("RECURRENT", result.classification());
        assertNull(result.latestSeverity());
    }

    @Test void increasingSelfReportedSeverityIsWorsening() {
        var result = SymptomTrendAnalyzer.analyze("headache", List.of(
                new SymptomTrendAnalyzer.Observation(at(1), 2),
                new SymptomTrendAnalyzer.Observation(at(2), 4),
                new SymptomTrendAnalyzer.Observation(at(3), 7)));
        assertEquals("WORSENING_REPORTED", result.classification());
        assertEquals(2, result.earliestSeverity());
        assertEquals(7, result.latestSeverity());
        assertTrue(result.evidence().contains("not a diagnosis"));
    }

    @Test void decreasingSelfReportedSeverityIsImproving() {
        var result = SymptomTrendAnalyzer.analyze("fatigue", List.of(
                new SymptomTrendAnalyzer.Observation(at(1), 8),
                new SymptomTrendAnalyzer.Observation(at(2), 5),
                new SymptomTrendAnalyzer.Observation(at(3), 3)));
        assertEquals("IMPROVING_REPORTED", result.classification());
    }

    @Test void aSingleReportIsInsufficientForTrend() {
        var result = SymptomTrendAnalyzer.analyze("nausea", List.of(
                new SymptomTrendAnalyzer.Observation(at(1), 4)));
        assertEquals("INSUFFICIENT_DATA", result.classification());
        assertEquals(1, result.reportCount());
    }
}
