package com.astrohealth.analytics.dto;

import java.time.Instant;
import java.util.List;

public record TrendResponse(Long astronautId, String range, Instant from, Instant to,
        List<TrendSummary> summaries, List<MetricPoint> history,
        int page, int size, long totalHistoryRecords, int totalPages) {}
