package com.astrohealth.metrics.dto;

import java.time.Instant;

public record SensorSyncResponse(
        int createdCount,
        int duplicateCount,
        int deletedCount,
        Instant synchronizedAt
) {
}
