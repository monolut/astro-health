package com.astrohealth.ai.voice;

import com.astrohealth.ai.longitudinal.dto.AssistantChatRequest;
import com.astrohealth.ai.longitudinal.service.LocalHealthAssistantService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeoutException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

@Service
public class VoiceAssistantService {
    private static final List<String> SUPPORTED_AUDIO_TYPES = List.of(
            "audio/webm", "audio/ogg", "audio/mp4", "audio/m4a", "audio/wav", "audio/x-wav", "audio/mpeg"
    );

    private final LocalHealthAssistantService assistant;
    private final ObjectMapper objectMapper;
    private final HttpClient localHttpClient;
    private final String whisperCommand;
    private final String whisperModel;
    private final int whisperThreads;
    private final long whisperTimeoutSeconds;
    private final String ffmpegCommand;
    private final long ffmpegTimeoutSeconds;
    private final String piperBaseUrl;
    private final long piperTimeoutSeconds;
    private final long maxUploadBytes;
    private final int maxRecordingSeconds;
    private final Path tempDirectory;
    private final String ollamaBaseUrl;
    private final String ollamaModel;

    public VoiceAssistantService(
            LocalHealthAssistantService assistant,
            ObjectMapper objectMapper,
            @Value("${app.voice.whisper.command:whisper-cli}") String whisperCommand,
            @Value("${app.voice.whisper.model:}") String whisperModel,
            @Value("${app.voice.whisper.threads:4}") int whisperThreads,
            @Value("${app.voice.whisper.timeout-seconds:180}") long whisperTimeoutSeconds,
            @Value("${app.voice.ffmpeg.command:ffmpeg}") String ffmpegCommand,
            @Value("${app.voice.ffmpeg.timeout-seconds:30}") long ffmpegTimeoutSeconds,
            @Value("${app.voice.piper.base-url:http://127.0.0.1:5000}") String piperBaseUrl,
            @Value("${app.voice.piper.timeout-seconds:60}") long piperTimeoutSeconds,
            @Value("${app.voice.max-upload-bytes:15728640}") long maxUploadBytes,
            @Value("${app.voice.max-recording-seconds:120}") int maxRecordingSeconds,
            @Value("${app.voice.temp-directory:${java.io.tmpdir}/astrohealth-voice}") String tempDirectory,
            @Value("${app.ai.ollama.base-url:http://localhost:11434}") String ollamaBaseUrl,
            @Value("${app.ai.ollama.model:qwen3.5:4b}") String ollamaModel
    ) {
        this.assistant = assistant;
        this.objectMapper = objectMapper;
        this.localHttpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build();
        this.whisperCommand = whisperCommand;
        this.whisperModel = whisperModel;
        this.whisperThreads = Math.max(1, Math.min(whisperThreads, 8));
        this.whisperTimeoutSeconds = whisperTimeoutSeconds;
        this.ffmpegCommand = ffmpegCommand;
        this.ffmpegTimeoutSeconds = ffmpegTimeoutSeconds;
        this.piperBaseUrl = stripTrailingSlash(piperBaseUrl);
        this.piperTimeoutSeconds = piperTimeoutSeconds;
        this.maxUploadBytes = maxUploadBytes;
        this.maxRecordingSeconds = maxRecordingSeconds;
        this.tempDirectory = Paths.get(tempDirectory).toAbsolutePath().normalize();
        this.ollamaBaseUrl = stripTrailingSlash(ollamaBaseUrl);
        this.ollamaModel = ollamaModel;
    }

    public VoiceRuntimeStatus status() {
        boolean whisperBinary = commandAvailable(whisperCommand);
        boolean whisperModelPresent = !whisperModel.isBlank() && Files.isReadable(Paths.get(whisperModel));
        boolean converterReady = commandAvailable(ffmpegCommand);
        boolean piperReady = httpAvailable(piperBaseUrl + "/info");
        boolean ollamaReady = modelAvailable();
        boolean whisperReady = whisperBinary && whisperModelPresent;
        return new VoiceRuntimeStatus(
                whisperReady,
                converterReady,
                piperReady,
                ollamaReady,
                whisperReady && converterReady && piperReady,
                whisperReady && converterReady && piperReady && ollamaReady,
                whisperBinary ? (whisperModelPresent ? "Whisper ready" : "Set WHISPER_MODEL_PATH") : "whisper-cli was not found",
                converterReady ? "ffmpeg ready" : "ffmpeg was not found",
                piperReady ? "Piper ready" : "Piper HTTP service is unavailable",
                ollamaReady ? "Configured Ollama model is ready" : "Ollama or its configured model is unavailable"
        );
    }

    public VoiceAssistantReply respond(MultipartFile upload) {
        validateUpload(upload);
        VoiceRuntimeStatus status = status();
        if (!status.speechReady()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Voice services are not ready: " + String.join("; ", List.of(
                            status.whisperMessage(), status.audioConverterMessage(), status.piperMessage())));
        }

        Path workDirectory = null;
        try {
            Files.createDirectories(tempDirectory);
            workDirectory = Files.createTempDirectory(tempDirectory, "turn-");
            Path uploaded = workDirectory.resolve("input" + extensionFor(upload.getContentType()));
            Path normalized = workDirectory.resolve("normalized.wav");
            Files.write(uploaded, upload.getBytes());
            convertAudio(uploaded, normalized);
            String transcript = transcribe(normalized, workDirectory.resolve("transcript"));
            if (transcript.isBlank()) {
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                        "No speech was recognized. Try a clearer or slightly longer recording.");
            }

            var reply = assistant.send(new AssistantChatRequest(transcript));
            byte[] wav = synthesize(reply.assistantMessage().content());
            return new VoiceAssistantReply(transcript, reply, "audio/wav", Base64.getEncoder().encodeToString(wav));
        } catch (ResponseStatusException exception) {
            throw exception;
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Voice processing was interrupted.");
        } catch (IOException exception) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Voice processing could not access its temporary audio files.");
        } catch (RuntimeException exception) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "A local voice service did not complete the request.");
        } finally {
            deleteTree(workDirectory);
        }
    }

    private void validateUpload(MultipartFile upload) {
        if (upload == null || upload.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Record a voice message before sending it.");
        }
        if (upload.getSize() > maxUploadBytes) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE, "Voice message is larger than the configured upload limit.");
        }
        String contentType = upload.getContentType() == null ? "" : upload.getContentType().split(";", 2)[0].trim().toLowerCase();
        if (!SUPPORTED_AUDIO_TYPES.contains(contentType)) {
            throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Use a browser recording in WebM, Ogg, MP4, WAV, or MP3 format.");
        }
    }

    private void convertAudio(Path input, Path output) throws IOException, InterruptedException {
        run(List.of(ffmpegCommand, "-hide_banner", "-loglevel", "error", "-nostdin", "-y", "-i", input.toString(),
                "-t", Integer.toString(maxRecordingSeconds), "-vn", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", output.toString()),
                ffmpegTimeoutSeconds, "Audio conversion failed. Check the recording and ffmpeg installation.");
    }

    private String transcribe(Path wav, Path outputBase) throws IOException, InterruptedException {
        List<String> command = new ArrayList<>(List.of(whisperCommand, "-m", whisperModel, "-f", wav.toString(),
                "-l", "auto", "-t", Integer.toString(whisperThreads), "-otxt", "-of", outputBase.toString(), "-np", "-nt"));
        run(command, whisperTimeoutSeconds, "Whisper transcription failed. Check WHISPER_MODEL_PATH and the whisper.cpp build.");
        Path textFile = Path.of(outputBase + ".txt");
        return Files.exists(textFile) ? Files.readString(textFile, StandardCharsets.UTF_8).trim() : "";
    }

    private byte[] synthesize(String text) throws IOException, InterruptedException {
        HttpRequest request = HttpRequest.newBuilder(URI.create(piperBaseUrl + "/synthesize"))
                .timeout(Duration.ofSeconds(piperTimeoutSeconds))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofByteArray(objectMapper.writeValueAsBytes(Map.of("text", text))))
                .build();
        HttpResponse<byte[]> response = localHttpClient.send(request, HttpResponse.BodyHandlers.ofByteArray());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new IllegalStateException("Piper returned HTTP " + response.statusCode());
        }
        byte[] audio = response.body();
        if (audio == null || audio.length == 0) throw new IllegalStateException("Piper returned no audio.");
        return audio;
    }

    private void run(List<String> command, long timeoutSeconds, String safeFailure) throws IOException, InterruptedException {
        Process process = new ProcessBuilder(command).redirectErrorStream(true).start();
        CompletableFuture<byte[]> output = CompletableFuture.supplyAsync(() -> {
            try (var stream = process.getInputStream()) { return stream.readAllBytes(); }
            catch (IOException exception) { return new byte[0]; }
        });
        if (!process.waitFor(timeoutSeconds, TimeUnit.SECONDS)) {
            process.destroyForcibly();
            throw new ResponseStatusException(HttpStatus.GATEWAY_TIMEOUT, safeFailure + " The local process timed out.");
        }
        byte[] log;
        try { log = output.get(2, TimeUnit.SECONDS); }
        catch (ExecutionException | TimeoutException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, safeFailure);
        }
        if (process.exitValue() != 0) {
            String details = new String(log, StandardCharsets.UTF_8).strip();
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, details.isBlank() ? safeFailure : safeFailure + " " + details.substring(0, Math.min(500, details.length())));
        }
    }

    private boolean modelAvailable() {
        try {
            HttpRequest request = HttpRequest.newBuilder(URI.create(ollamaBaseUrl + "/api/tags"))
                    .timeout(Duration.ofSeconds(3)).GET().build();
            HttpResponse<byte[]> response = localHttpClient.send(request, HttpResponse.BodyHandlers.ofByteArray());
            if (response.statusCode() < 200 || response.statusCode() >= 300) return false;
            JsonNode models = objectMapper.readTree(response.body()).path("models");
            if (!models.isArray()) return false;
            for (JsonNode model : models) if (ollamaModel.equals(model.path("name").asText())) return true;
            return false;
        } catch (Exception unavailable) { return false; }
    }

    private boolean httpAvailable(String url) {
        try {
            HttpRequest request = HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(3)).GET().build();
            int status = localHttpClient.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
            return status >= 200 && status < 300;
        } catch (Exception unavailable) { return false; }
    }

    private static boolean commandAvailable(String command) {
        Path requested;
        try { requested = Paths.get(command); } catch (RuntimeException invalid) { return false; }
        if (requested.isAbsolute() || command.contains("/")) return Files.isExecutable(requested);
        String path = System.getenv("PATH");
        if (path == null) return false;
        for (String directory : path.split(java.io.File.pathSeparator)) {
            if (Files.isExecutable(Paths.get(directory).resolve(command))) return true;
        }
        return false;
    }

    private static String extensionFor(String contentType) {
        if (contentType == null) return ".webm";
        String type = contentType.split(";", 2)[0].trim().toLowerCase();
        return switch (type) {
            case "audio/ogg" -> ".ogg";
            case "audio/mp4", "audio/m4a" -> ".m4a";
            case "audio/wav", "audio/x-wav" -> ".wav";
            case "audio/mpeg" -> ".mp3";
            default -> ".webm";
        };
    }

    private static void deleteTree(Path directory) {
        if (directory == null || !Files.exists(directory)) return;
        try (var files = Files.walk(directory)) {
            files.sorted(java.util.Comparator.reverseOrder()).forEach(path -> {
                try { Files.deleteIfExists(path); } catch (IOException ignored) { }
            });
        } catch (IOException ignored) { }
    }

    private static String stripTrailingSlash(String value) {
        return value.endsWith("/") ? value.substring(0, value.length() - 1) : value;
    }
}
