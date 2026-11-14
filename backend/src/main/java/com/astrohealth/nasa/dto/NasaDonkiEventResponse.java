package com.astrohealth.nasa.dto;
import java.time.Instant;
public record NasaDonkiEventResponse(Long id, String eventType, String externalId, String title, Instant eventDate, Instant peakTime, Instant endTime, String classification, String location, String description, String associatedEvents, String sourceUrl, String source, Instant retrievedAt) {}
