package com.astrohealth.ai.voice;

import com.astrohealth.ai.longitudinal.dto.LongitudinalResponses.AssistantReply;

public record VoiceAssistantReply(
        String transcript,
        AssistantReply reply,
        String audioContentType,
        String audioBase64
) {}
