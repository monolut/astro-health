package com.astrohealth.ai.voice;

import com.astrohealth.ai.longitudinal.dto.AssistantChatRequest;
import com.astrohealth.ai.longitudinal.dto.LongitudinalResponses.AssistantReply;
import com.astrohealth.ai.longitudinal.service.LocalHealthAssistantService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.io.ByteArrayOutputStream;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.concurrent.TimeUnit;

@Service
public class VoiceAssistantService {
    private static final Logger log = LoggerFactory.getLogger(VoiceAssistantService.class);
    private final LocalHealthAssistantService assistant;
    @Value("${app.voice.whisper-bin:}") private String whisperBin;
    @Value("${app.voice.whisper-model:}") private String whisperModel;
    @Value("${app.voice.ffmpeg-bin:/opt/homebrew/bin/ffmpeg}") private String ffmpegBin;
    @Value("${app.voice.ollama-url:${app.ai.ollama.base-url:http://127.0.0.1:11434}}") private String ollamaUrl;
    @Value("${app.ai.ollama.model:qwen3.5:4b}") private String ollamaModel;
    @Value("${app.voice.piper-url:http://127.0.0.1:5000}") private String piperUrl;
    @Value("${app.voice.piper-voice:en_US-lessac-medium}") private String piperVoice;
    @Value("${app.voice.max-upload-bytes:15728640}") private long maxUploadBytes;
    @Value("${app.voice.max-recording-seconds:120}") private int maxSeconds;
    @Value("${app.voice.whisper-timeout-seconds:180}") private int whisperTimeout;
    @Value("${app.voice.whisper-threads:4}") private int whisperThreads;
    @Value("${app.voice.whisper-language:en}") private String whisperLanguage;
    @Value("${app.voice.ffmpeg-timeout-seconds:30}") private int ffmpegTimeout;
    @Value("${app.voice.piper-timeout-seconds:60}") private int piperTimeout;
    @Value("${app.voice.temp-directory:${java.io.tmpdir}/astrohealth-voice}") private String tempDirectory;
    private final java.net.http.HttpClient http = java.net.http.HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build();

    public VoiceAssistantService(LocalHealthAssistantService assistant) { this.assistant = assistant; }

    public record ComponentStatus(boolean available) {}
    public record VoiceStatus(ComponentStatus whisper, ComponentStatus ffmpeg, ComponentStatus ollama, ComponentStatus piper, boolean available) {}
    public record VoiceReply(String transcription, String assistantResponse, String audioBase64, String audioContentType,
                             Long userMessageId, Long assistantMessageId, String audioError, String trendNotice) {}

    public VoiceStatus status() {
        boolean whisper = executable(whisperBin) && regularFile(whisperModel);
        boolean ffmpeg = executable(ffmpegBin) && executable(expand(ffmpegBin).replaceAll("ffmpeg$", "ffprobe"));
        boolean ollama = false;
        try {
            var request = java.net.http.HttpRequest.newBuilder(java.net.URI.create(trim(ollamaUrl) + "/api/tags")).timeout(Duration.ofSeconds(3)).GET().build();
            var response = http.send(request, java.net.http.HttpResponse.BodyHandlers.ofString());
            String body = response.body().replace(" ", "");
            ollama = response.statusCode() == 200 && (body.contains("\"name\":\"" + ollamaModel + "\"") || body.contains("\"model\":\"" + ollamaModel + "\""));
        } catch (Exception ignored) { }
        boolean piper = false;
        try {
            var req = java.net.http.HttpRequest.newBuilder(java.net.URI.create(trim(piperUrl) + "/voices")).timeout(Duration.ofSeconds(3)).GET().build();
            var response = http.send(req, java.net.http.HttpResponse.BodyHandlers.ofString());
            var infoRequest = java.net.http.HttpRequest.newBuilder(java.net.URI.create(trim(piperUrl) + "/info")).timeout(Duration.ofSeconds(3)).GET().build();
            var infoResponse = http.send(infoRequest, java.net.http.HttpResponse.BodyHandlers.ofString());
            piper = response.statusCode() == 200 && response.body().contains("\"" + piperVoice + "\"")
                    && infoResponse.statusCode() == 200 && infoResponse.body().contains("\"name\":\"" + piperVoice + "\"");
        } catch (Exception ignored) { }
        return new VoiceStatus(new ComponentStatus(whisper), new ComponentStatus(ffmpeg), new ComponentStatus(ollama), new ComponentStatus(piper), whisper && ffmpeg && ollama && piper);
    }

    public VoiceReply process(MultipartFile audio) {
        if (audio == null || audio.isEmpty()) throw error(HttpStatus.BAD_REQUEST, "The audio recording is empty.");
        if (audio.getSize() > maxUploadBytes) throw error(HttpStatus.PAYLOAD_TOO_LARGE, "The audio recording exceeds the 15 MB limit.");
        VoiceStatus dependencies = status();
        if (!dependencies.whisper().available()) throw error(HttpStatus.SERVICE_UNAVAILABLE, "Speech recognition is not configured or available.");
        if (!dependencies.ffmpeg().available()) throw error(HttpStatus.SERVICE_UNAVAILABLE, "Audio conversion is unavailable.");
        Path dir = null;
        try {
            Files.createDirectories(Path.of(expand(tempDirectory)));
            dir = Files.createTempDirectory(Path.of(expand(tempDirectory)), "voice-");
            Path input = dir.resolve("upload.bin"), wav = dir.resolve("normalized.wav"), outBase = dir.resolve("transcript");
            try (var inputStream = audio.getInputStream(); var outputStream = Files.newOutputStream(input)) { inputStream.transferTo(outputStream); }
            double seconds = probeDuration(input);
            if (seconds <= 0.05) throw error(HttpStatus.BAD_REQUEST, "The recording contains no usable audio.");
            if (seconds > maxSeconds) throw error(HttpStatus.PAYLOAD_TOO_LARGE, "The recording is longer than the " + maxSeconds + "-second limit.");
            run(List.of(expand(ffmpegBin), "-nostdin", "-v", "error", "-i", input.toString(), "-ac", "1", "-ar", "16000", "-y", wav.toString()), ffmpegTimeout, "Audio conversion failed. Check that the recording is a supported audio format.");
            run(List.of(expand(whisperBin), "-m", expand(whisperModel), "-f", wav.toString(), "-l", whisperLanguage, "-otxt", "-of", outBase.toString(), "-t", String.valueOf(whisperThreads), "-np"), whisperTimeout, "Speech recognition failed. Please record a clearer message and try again.");
            Path transcriptFile = dir.resolve("transcript.txt");
            if (!Files.isRegularFile(transcriptFile)) throw error(HttpStatus.BAD_GATEWAY, "Speech recognition did not return a transcription.");
            String transcript = Files.readString(transcriptFile, StandardCharsets.UTF_8).trim();
            if (transcript.isBlank()) throw error(HttpStatus.BAD_REQUEST, "No speech was recognized. Please try again.");
            if (transcript.length() > 2000) transcript = transcript.substring(0, 2000);
            AssistantReply reply;
            try { reply = assistant.send(new AssistantChatRequest(transcript)); }
            catch (RuntimeException e) { throw error(HttpStatus.BAD_GATEWAY, "The assistant could not process this message. Please try again."); }
            String text = reply.assistantMessage().content();
            try {
                var request = java.net.http.HttpRequest.newBuilder(java.net.URI.create(trim(piperUrl) + "/synthesize")).timeout(Duration.ofSeconds(piperTimeout))
                        .header("Content-Type", "application/json")
                        .POST(java.net.http.HttpRequest.BodyPublishers.ofString("{\"text\":" + json(text) + ",\"voice\":" + json(piperVoice) + "}")).build();
                var result = http.send(request, java.net.http.HttpResponse.BodyHandlers.ofByteArray());
                byte[] audioBytes = result.body();
                if (result.statusCode() < 200 || result.statusCode() >= 300 || !isWav(audioBytes)) throw new IOException("Piper did not return WAV audio");
                return new VoiceReply(transcript, text, Base64.getEncoder().encodeToString(audioBytes), "audio/wav",
                        reply.astronautMessage().id(), reply.assistantMessage().id(), null, reply.trendNotice());
            } catch (Exception ttsError) {
                log.warn("Piper synthesis unavailable ({})", ttsError.getClass().getSimpleName());
                return new VoiceReply(transcript, text, null, null, reply.astronautMessage().id(), reply.assistantMessage().id(), "The assistant replied, but audio playback is unavailable right now.", reply.trendNotice());
            }
        } catch (ResponseStatusException e) { throw e; }
        catch (Exception e) { log.warn("Voice processing failed ({})", e.getClass().getSimpleName()); throw error(HttpStatus.BAD_GATEWAY, "Voice processing failed. Please try again."); }
        finally { if (dir != null) try (var paths = Files.walk(dir)) { paths.sorted(java.util.Comparator.reverseOrder()).forEach(p -> { try { Files.deleteIfExists(p); } catch (IOException ignored) { } }); } catch (IOException ignored) { } }
    }

    private double probeDuration(Path input) {
        String ffprobe = expand(ffmpegBin).replaceAll("ffmpeg$", "ffprobe");
        if (!executable(ffprobe)) return maxSeconds + 1d;
        try { String output = run(List.of(ffprobe, "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", input.toString()), ffmpegTimeout, "Unable to inspect the recording duration."); return Double.parseDouble(output.trim()); }
        catch (Exception e) { throw error(HttpStatus.BAD_REQUEST, "The audio recording is invalid or its duration could not be read."); }
    }
    private String run(List<String> command, int timeout, String message) {
        try {
            Process p = new ProcessBuilder(command).redirectErrorStream(true).start();
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            Thread reader = Thread.ofVirtual().start(() -> { try { p.getInputStream().transferTo(output); } catch (IOException ignored) { } });
            boolean done = p.waitFor(timeout, TimeUnit.SECONDS);
            if (!done) { p.destroyForcibly(); p.waitFor(); reader.join(); throw error(HttpStatus.GATEWAY_TIMEOUT, "Voice processing timed out. Please try a shorter recording."); }
            reader.join();
            if (p.exitValue() != 0) throw error(HttpStatus.BAD_GATEWAY, message);
            return output.toString(StandardCharsets.UTF_8);
        }
        catch (ResponseStatusException e) { throw e; } catch (Exception e) { throw error(HttpStatus.SERVICE_UNAVAILABLE, message); }
    }
    private boolean executable(String path) { try { return Files.isExecutable(Path.of(expand(path))); } catch (Exception e) { return false; } }
    private boolean regularFile(String path) { try { return Files.isRegularFile(Path.of(expand(path))); } catch (Exception e) { return false; } }
    private String expand(String value) { if (value == null) return ""; return value.replace("${user.home}", System.getProperty("user.home")).replace("$HOME", System.getProperty("user.home")); }
    private String trim(String value) { return value.replaceAll("/+$", ""); }
    private String json(String value) {
        StringBuilder escaped = new StringBuilder("\"");
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            switch (c) {
                case '"' -> escaped.append("\\\"");
                case '\\' -> escaped.append("\\\\");
                case '\b' -> escaped.append("\\b");
                case '\f' -> escaped.append("\\f");
                case '\n' -> escaped.append("\\n");
                case '\r' -> escaped.append("\\r");
                case '\t' -> escaped.append("\\t");
                default -> { if (c < 0x20) escaped.append(String.format("\\u%04x", (int) c)); else escaped.append(c); }
            }
        }
        return escaped.append('"').toString();
    }
    private boolean isWav(byte[] bytes) {
        return bytes != null && bytes.length >= 44
                && bytes[0] == 'R' && bytes[1] == 'I' && bytes[2] == 'F' && bytes[3] == 'F'
                && bytes[8] == 'W' && bytes[9] == 'A' && bytes[10] == 'V' && bytes[11] == 'E';
    }
    private ResponseStatusException error(HttpStatus status, String message) { return new ResponseStatusException(status, message); }
}
