
package com.astrohealth.ai.dto;

import java.time.Instant;

public record AIInsightResponse(
        Long metricId,
        String provider,
        AIInsightContent content,
        Instant generatedAt
) {
}
