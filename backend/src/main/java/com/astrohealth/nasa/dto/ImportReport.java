package com.astrohealth.nasa.dto;

import java.time.Instant;

public record ImportReport(
        Long astronautId,
        String datasetId,
        String sourceFileName,
        int importedRows,
        Instant importedAt
) {
}