package com.astrohealth.astronaut.dto;

import java.time.Instant;

public record AstronautResponse(
        Long id,
        String fullName,
        String nationality,
        String missionName,
        Instant createdAt
) {
}