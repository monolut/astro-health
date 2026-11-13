package com.astrohealth.analytics.service;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.time.*;

public record AnalyticsRange(String label, Instant from, Instant to, Duration duration) {
    public static AnalyticsRange resolve(String range, LocalDate fromDate, LocalDate toDate) {
        Instant now = Instant.now();
        if (range == null || range.isBlank() || "7d".equalsIgnoreCase(range)) return duration("7d", now, Duration.ofDays(7));
        if ("24h".equalsIgnoreCase(range)) return duration("24h", now, Duration.ofHours(24));
        if ("30d".equalsIgnoreCase(range)) return duration("30d", now, Duration.ofDays(30));
        if ("custom".equalsIgnoreCase(range)) {
            if (fromDate == null || toDate == null || fromDate.isAfter(toDate))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Custom range requires from and to dates with from <= to");
            Instant from = fromDate.atStartOfDay(ZoneOffset.UTC).toInstant();
            Instant to = toDate.plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant();
            if (Duration.between(from, to).compareTo(Duration.ofDays(366)) > 0)
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Custom date range cannot exceed 366 days");
            return new AnalyticsRange("custom", from, to, Duration.between(from, to));
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "range must be 24h, 7d, 30d, or custom");
    }
    private static AnalyticsRange duration(String label, Instant to, Duration d) { return new AnalyticsRange(label, to.minus(d), to, d); }
}
