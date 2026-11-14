package com.astrohealth.analytics.dto;

import java.time.Instant;
import java.util.List;

public record TimelineResponse(Long astronautId, Instant from, Instant to,
        List<TimelineItem> items, int page, int size, long totalElements,
        int totalPages) {}
