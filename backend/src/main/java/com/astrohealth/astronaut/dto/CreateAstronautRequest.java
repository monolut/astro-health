package com.astrohealth.astronaut.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateAstronautRequest(

        @NotBlank(message = "Full name is required")
        @Size(max = 150, message = "Full name must not exceed 150 characters")
        String fullName,

        @Size(max = 100, message = "Nationality must not exceed 100 characters")
        String nationality,

        @Size(max = 150, message = "Mission name must not exceed 150 characters")
        String missionName

) {
}