package com.astrohealth.ai.voice;

public record VoiceRuntimeStatus(
        boolean whisperReady,
        boolean audioConverterReady,
        boolean piperReady,
        boolean ollamaReady,
        boolean speechReady,
        boolean voiceAssistantReady,
        String whisperMessage,
        String audioConverterMessage,
        String piperMessage,
        String ollamaMessage
) {}
