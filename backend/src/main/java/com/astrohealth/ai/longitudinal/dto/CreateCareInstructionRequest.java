package com.astrohealth.ai.longitudinal.dto;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
public record CreateCareInstructionRequest(@NotBlank @Size(max=1500) String instruction,
        @Size(max=300) String frequency, LocalDate startDate, LocalDate endDate, Long sourceMessageId) {}
