package com.astrohealth.auth.dto;

import com.astrohealth.auth.entity.UserRole;

import java.util.UUID;

public record AuthResponse(
        String accessToken,
        String tokenType,
        long expiresIn,
        UUID userId,
        String email,
        UserRole role,
        Long astronautId,
        String crewId
) {
}