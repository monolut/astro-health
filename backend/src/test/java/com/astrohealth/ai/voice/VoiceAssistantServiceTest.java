package com.astrohealth.ai.voice;

import com.astrohealth.ai.longitudinal.service.LocalHealthAssistantService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;

class VoiceAssistantServiceTest {
    private VoiceAssistantService service() {
        return new VoiceAssistantService(
                mock(LocalHealthAssistantService.class), new ObjectMapper(),
                "whisper-cli", "/missing/model.bin", 4, 180,
                "ffmpeg", 30, "http://127.0.0.1:5000", 60,
                5, 120, "/tmp/astrohealth-voice-test",
                "http://127.0.0.1:11434", "qwen3.5:4b");
    }

    @Test
    void rejectsNonAudioUploadsBeforeCallingLocalServices() {
        var upload = new MockMultipartFile("audio", "message.txt", "text/plain", "hello".getBytes());

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service().respond(upload));

        assertEquals(415, exception.getStatusCode().value());
    }

    @Test
    void rejectsRecordingsAboveConfiguredLimit() {
        var upload = new MockMultipartFile("audio", "message.webm", "audio/webm", new byte[6]);

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service().respond(upload));

        assertEquals(413, exception.getStatusCode().value());
    }
}
