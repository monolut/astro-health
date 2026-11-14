package com.astrohealth.ai.longitudinal.dto;
import jakarta.validation.constraints.*;
public record ReportSymptomRequest(@NotBlank @Size(max=2000) String description,
        @Size(max=80) String symptomKey, @Size(max=200) String duration,
        @Min(0) @Max(10) Integer severity) {}
