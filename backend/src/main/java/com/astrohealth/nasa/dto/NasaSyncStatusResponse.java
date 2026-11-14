package com.astrohealth.nasa.dto;
import java.time.Instant;
public record NasaSyncStatusResponse(String source, String status, Instant lastAttemptAt, Instant lastSuccessAt, int recordsImported, String errorSummary) {}
