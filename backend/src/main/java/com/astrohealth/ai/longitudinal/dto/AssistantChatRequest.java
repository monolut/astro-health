package com.astrohealth.ai.longitudinal.dto;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
public record AssistantChatRequest(@NotBlank @Size(max=2000) String content) {}
