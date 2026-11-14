package com.astrohealth.analytics.service;

import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import java.time.*;
import static org.junit.jupiter.api.Assertions.*;

class AnalyticsRangeTest {
    @Test void customDatesUseUtcInclusiveCalendarDays() {
        AnalyticsRange range = AnalyticsRange.resolve("custom", LocalDate.parse("2026-01-01"), LocalDate.parse("2026-01-02"));
        assertEquals(Instant.parse("2026-01-01T00:00:00Z"), range.from());
        assertEquals(Instant.parse("2026-01-03T00:00:00Z"), range.to());
        assertEquals(Duration.ofDays(2), range.duration());
    }
    @Test void invalidCustomRangeIsRejected() {
        assertThrows(ResponseStatusException.class, () -> AnalyticsRange.resolve("custom", LocalDate.parse("2026-02-02"), LocalDate.parse("2026-02-01")));
    }
}
