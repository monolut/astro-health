package com.astrohealth.ai.voice;

import com.astrohealth.ai.longitudinal.dto.LongitudinalResponses.AssistantMessage;
import com.astrohealth.ai.longitudinal.dto.LongitudinalResponses.AssistantReply;
import com.astrohealth.ai.longitudinal.service.LocalHealthAssistantService;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.util.ReflectionTestUtils;

import java.net.InetSocketAddress;
import java.nio.file.*;
import java.time.Instant;
import java.util.Comparator;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class VoiceAssistantServiceTest {
    private HttpServer piper;
    private Path temp;

    @AfterEach void cleanup() throws Exception {
        if (piper != null) piper.stop(0);
        if (temp != null && Files.exists(temp)) try (var paths = Files.walk(temp)) { paths.sorted(Comparator.reverseOrder()).forEach(path -> { try { Files.deleteIfExists(path); } catch (Exception ignored) { } }); }
    }

    @Test void emptyAndOversizedRecordingsAreRejectedBeforeProcessing() {
        VoiceAssistantService service = new VoiceAssistantService(mock(LocalHealthAssistantService.class));
        var empty = new MockMultipartFile("audio", "empty.webm", "audio/webm", new byte[0]);
        assertEquals(400, assertThrows(org.springframework.web.server.ResponseStatusException.class, () -> service.process(empty)).getStatusCode().value());
        ReflectionTestUtils.setField(service, "maxUploadBytes", 2L);
        var large = new MockMultipartFile("audio", "large.webm", "audio/webm", new byte[]{1, 2, 3});
        assertEquals(413, assertThrows(org.springframework.web.server.ResponseStatusException.class, () -> service.process(large)).getStatusCode().value());
    }

    @Test void voicePipelineReusesAssistantAndReturnsAudioThenCleansTemporaryFiles() throws Exception {
        temp = Files.createTempDirectory("voice-test");
        Path bin = Files.createDirectory(temp.resolve("bin"));
        Path whisper = script(bin.resolve("whisper"), "#!/bin/sh\nwhile [ $# -gt 0 ]; do if [ \"$1\" = \"-of\" ]; then shift; printf 'How am I sleeping?\\n' > \"$1.txt\"; break; fi; shift; done\n");
        Path ffmpeg = script(bin.resolve("ffmpeg"), "#!/bin/sh\nfor last do :; done\n: > \"$last\"\n");
        Path ffprobe = script(bin.resolve("ffprobe"), "#!/bin/sh\necho 2.0\n");
        Path model = Files.writeString(temp.resolve("model.bin"), "model");
        Path work = Files.createDirectory(temp.resolve("work"));
        byte[] wav = new byte[64];
        wav[0] = 'R'; wav[1] = 'I'; wav[2] = 'F'; wav[3] = 'F';
        wav[8] = 'W'; wav[9] = 'A'; wav[10] = 'V'; wav[11] = 'E';
        AtomicBoolean failSpeech = new AtomicBoolean();
        piper = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        piper.createContext("/voices", exchange -> { byte[] body = "{\"en_US-lessac-medium\":{}}".getBytes(); exchange.sendResponseHeaders(200, body.length); exchange.getResponseBody().write(body); exchange.close(); });
        piper.createContext("/info", exchange -> { byte[] body = "{\"voice\":{\"name\":\"en_US-lessac-medium\"}}".getBytes(); exchange.sendResponseHeaders(200, body.length); exchange.getResponseBody().write(body); exchange.close(); });
        piper.createContext("/synthesize", exchange -> { exchange.getRequestBody().readAllBytes(); if (failSpeech.get()) { exchange.sendResponseHeaders(503, -1); exchange.close(); return; } exchange.getResponseHeaders().add("Content-Type", "text/html; charset=utf-8"); exchange.sendResponseHeaders(200, wav.length); exchange.getResponseBody().write(wav); exchange.close(); });
        piper.start();

        LocalHealthAssistantService assistant = mock(LocalHealthAssistantService.class);
        var user = new AssistantMessage(41L, "ASTRONAUT", "How am I sleeping?", null, Instant.now());
        var reply = new AssistantMessage(42L, "ASSISTANT", "Your sleep records show a short night.", "qwen3.5:4b", Instant.now());
        when(assistant.send(any())).thenReturn(new AssistantReply(user, reply, null));
        VoiceAssistantService service = new VoiceAssistantService(assistant);
        ReflectionTestUtils.setField(service, "whisperBin", whisper.toString());
        ReflectionTestUtils.setField(service, "whisperModel", model.toString());
        ReflectionTestUtils.setField(service, "ffmpegBin", ffmpeg.toString());
        ReflectionTestUtils.setField(service, "maxUploadBytes", 15L * 1024 * 1024);
        ReflectionTestUtils.setField(service, "maxSeconds", 120);
        ReflectionTestUtils.setField(service, "ffmpegTimeout", 5);
        ReflectionTestUtils.setField(service, "whisperTimeout", 5);
        ReflectionTestUtils.setField(service, "whisperLanguage", "en");
        ReflectionTestUtils.setField(service, "piperTimeout", 5);
        ReflectionTestUtils.setField(service, "piperUrl", "http://127.0.0.1:" + piper.getAddress().getPort());
        ReflectionTestUtils.setField(service, "piperVoice", "en_US-lessac-medium");
        ReflectionTestUtils.setField(service, "tempDirectory", work.toString());
        ReflectionTestUtils.setField(service, "ollamaUrl", "http://127.0.0.1:1");

        var input = new MockMultipartFile("audio", "voice.webm", "audio/webm", new byte[]{1, 2, 3});
        var result = service.process(input);
        assertEquals("How am I sleeping?", result.transcription());
        assertEquals(reply.content(), result.assistantResponse());
        assertEquals(41L, result.userMessageId());
        assertEquals(42L, result.assistantMessageId());
        assertNotNull(result.audioBase64(), result.audioError());
        assertEquals("audio/wav", result.audioContentType());
        assertNull(result.audioError());
        assertTrue(Files.list(work).findAny().isEmpty(), "temporary audio directory is removed");
        failSpeech.set(true);
        var textOnly = service.process(input);
        assertEquals(reply.content(), textOnly.assistantResponse());
        assertNull(textOnly.audioBase64());
        assertNotNull(textOnly.audioError());
        assertTrue(Files.list(work).findAny().isEmpty(), "temporary files are removed after TTS failure");

        Path failedWhisper = script(bin.resolve("failed-whisper"), "#!/bin/sh\nexit 1\n");
        ReflectionTestUtils.setField(service, "whisperBin", failedWhisper.toString());
        var transcriptionFailure = assertThrows(org.springframework.web.server.ResponseStatusException.class, () -> service.process(input));
        assertEquals(502, transcriptionFailure.getStatusCode().value());
        assertTrue(Files.list(work).findAny().isEmpty(), "temporary files are removed after transcription failure");

        ReflectionTestUtils.setField(service, "whisperBin", whisper.toString());
        when(assistant.send(any())).thenThrow(new IllegalStateException("mock assistant outage"));
        var assistantFailure = assertThrows(org.springframework.web.server.ResponseStatusException.class, () -> service.process(input));
        assertEquals(502, assistantFailure.getStatusCode().value());
        assertTrue(Files.list(work).findAny().isEmpty(), "temporary files are removed after assistant failure");

        script(bin.resolve("ffprobe"), "#!/bin/sh\necho 121\n");
        var tooLong = assertThrows(org.springframework.web.server.ResponseStatusException.class, () -> service.process(input));
        assertEquals(413, tooLong.getStatusCode().value());
        assertTrue(Files.list(work).findAny().isEmpty(), "temporary files are removed after duration rejection");
        verify(assistant, times(3)).send(any());
    }

    private Path script(Path path, String content) throws Exception { Files.writeString(path, content); path.toFile().setExecutable(true); return path; }
}
