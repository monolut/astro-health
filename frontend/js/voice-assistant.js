class VoiceAssistant {
    constructor() {
        this.recorder = null;
        this.stream = null;
        this.chunks = [];
        this.recording = false;
        this.starting = false;
        this.canceling = false;
        this.processing = false;
        this.startedAt = 0;
        this.timer = null;
        this.blob = null;
        this.playbackUrl = null;
        this.available = false;
        this.mode = "message";
        this.bind();
        if (window.apiService?.isApiMode && window.authService?.getCurrentUser()?.role === "ASTRONAUT") this.checkStatus();
        else { this.recordButton.disabled = true; this.setState("Voice is available to signed-in astronauts in API mode."); }
        window.addEventListener("pagehide", () => this.cleanup());
    }
    bind() {
        this.recordButton = document.getElementById("voiceRecord");
        if (!this.recordButton) return;
        document.getElementById("voiceStop").addEventListener("click", () => this.stop());
        document.getElementById("voiceCancel").addEventListener("click", () => this.cancel());
        document.getElementById("voiceSubmit").addEventListener("click", () => this.submit());
        document.querySelectorAll(".voice-mode-button").forEach(button => button.addEventListener("click", () => this.selectMode(button.dataset.mode)));
        this.recordButton.addEventListener("click", () => this.start());
        document.getElementById("voicePlayback").addEventListener("play", () => this.setState("Assistant speaking"));
        document.getElementById("voicePlayback").addEventListener("ended", () => this.setState("Ready"));
        document.getElementById("voicePlayback").addEventListener("pause", () => { if (!this.processing && !this.recording) this.setState("Ready"); });
    }
    async checkStatus() {
        try {
            const status = await window.apiService.getAIVoiceStatus();
            this.available = Boolean(status?.available);
            const missing = Object.entries(status || {}).filter(([key, value]) => key !== "available" && !value?.available).map(([key]) => key);
            document.getElementById("voiceAvailability").textContent = this.available ? "Voice services ready" : `Unavailable: ${missing.join(", ") || "voice services"}`;
            this.recordButton.disabled = !this.available;
            if (!this.available) this.showError("Voice messaging is disabled until the required local services are available.");
        } catch (error) {
            document.getElementById("voiceAvailability").textContent = "Voice status unavailable";
            this.recordButton.disabled = true;
            this.showError("Voice services could not be checked. Check your sign-in and backend connection.");
        }
    }
    selectMode(mode) {
        this.mode = mode;
        document.querySelectorAll(".voice-mode-button").forEach(button => { const selected = button.dataset.mode === mode; button.classList.toggle("is-selected", selected); button.setAttribute("aria-pressed", String(selected)); });
        document.getElementById("voiceModeNote").textContent = mode === "conversation" ? "Turn-based conversation: record, stop, wait for ASTRO, then start the next turn. This is not continuous real-time audio." : "Record a message, then submit it for transcription and an assistant reply.";
    }
    async start() {
        if (!this.available || this.recording || this.starting || this.processing) return;
        this.stopPlayback(); this.clearError();
        if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { this.showError("This browser does not support audio recording. Try a current version of Chrome, Edge, or Safari."); return; }
        this.starting = true; this.updateControls();
        try {
            this.stream = await navigator.mediaDevices.getUserMedia({audio: true});
            const mime = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find(type => MediaRecorder.isTypeSupported?.(type));
            this.recorder = mime ? new MediaRecorder(this.stream, {mimeType: mime}) : new MediaRecorder(this.stream);
            this.chunks = [];
            this.recorder.addEventListener("dataavailable", event => { if (event.data?.size) this.chunks.push(event.data); });
            this.recorder.addEventListener("stop", () => { if (this.canceling) { this.canceling = false; this.releaseStream(); this.updateControls(); return; } this.blob = new Blob(this.chunks, {type: this.recorder.mimeType || "audio/webm"}); this.releaseStream(); this.updateControls(); });
            this.recorder.start(); this.recording = true; this.startedAt = Date.now(); this.timer = setInterval(() => this.updateTimer(), 250); this.setState("Recording"); this.updateControls();
        } catch (error) {
            this.releaseStream();
            this.showError(error.name === "NotAllowedError" || error.name === "SecurityError" ? "Microphone permission was denied. Allow microphone access in your browser settings and try again." : error.name === "NotFoundError" ? "No microphone was found. Connect a microphone and try again." : "The microphone could not start. Check browser permissions and try again.");
            this.setState("Error");
        } finally {
            this.starting = false; this.updateControls();
        }
    }
    stop() {
        if (!this.recording || !this.recorder) return;
        this.recording = false; clearInterval(this.timer); this.timer = null;
        try { this.recorder.stop(); } catch (_) { this.releaseStream(); }
        this.setState("Ready"); this.updateControls();
    }
    cancel() {
        if (this.recording && this.recorder) { this.canceling = true; this.recorder.ondataavailable = null; try { this.recorder.stop(); } catch (_) { this.canceling = false; } }
        this.recording = false; this.blob = null; this.chunks = []; clearInterval(this.timer); this.timer = null; this.releaseStream(); this.updateTimer(true); this.updateControls(); this.clearError(); this.setState("Ready");
    }
    async submit() {
        if (!this.blob || this.processing || !this.available) return;
        const blob = this.blob;
        this.processing = true; this.blob = null; this.clearError(); this.stopPlayback(); this.setState("Processing"); this.updateControls();
        const pending = window.aiCompanion?.renderPending();
        try {
            const result = await window.apiService.sendAIVoiceMessage(blob);
            pending?.remove();
            const assistant = window.aiCompanion;
            const transcriptMessage = assistant?.renderMessage("ASTRONAUT", result.transcription, new Date().toISOString());
            if (transcriptMessage) { const label = document.createElement("small"); label.className = "voice-transcription-label"; label.textContent = "Voice transcription"; transcriptMessage.appendChild(label); }
            assistant?.renderMessage("ASSISTANT", result.assistantResponse, new Date().toISOString());
            assistant?.scrollChat();
            if (result.audioBase64) {
                const bytes = Uint8Array.from(atob(result.audioBase64), char => char.charCodeAt(0));
                const audio = document.getElementById("voicePlayback");
                this.revokePlayback(); this.playbackUrl = URL.createObjectURL(new Blob([bytes], {type: result.audioContentType || "audio/wav"}));
                audio.src = this.playbackUrl; audio.hidden = false;
                try { await audio.play(); } catch (_) { this.setState("Ready"); }
            } else this.setState("Ready");
            if (result.audioError) this.showError(result.audioError);
            if (assistant?.loadIntelligence) await assistant.loadIntelligence();
        } catch (error) {
            pending?.remove(); this.showError(error.message || "Voice processing failed. Please try again."); this.setState("Error");
        } finally { this.processing = false; this.updateControls(); }
    }
    updateControls() {
        const stop = document.getElementById("voiceStop"), cancel = document.getElementById("voiceCancel"), submit = document.getElementById("voiceSubmit");
        this.recordButton.disabled = !this.available || this.recording || this.starting || this.processing;
        stop.disabled = !this.recording; cancel.disabled = !this.recording && !this.blob; submit.disabled = !this.blob || this.processing;
    }
    updateTimer(reset = false) {
        const seconds = reset ? 0 : Math.floor((Date.now() - this.startedAt) / 1000);
        document.getElementById("voiceTimer").textContent = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
        if (seconds >= 120 && this.recording) { this.stop(); this.showError("Recording limit reached (120 seconds). Send the recording or cancel it."); }
    }
    setState(value) { const state = document.getElementById("voiceState"); if (state) state.textContent = value; }
    showError(value) { const error = document.getElementById("voiceError"); error.textContent = value; error.hidden = false; }
    clearError() { const error = document.getElementById("voiceError"); error.textContent = ""; error.hidden = true; }
    stopPlayback() { const audio = document.getElementById("voicePlayback"); audio?.pause(); if (audio) audio.currentTime = 0; }
    revokePlayback() { if (this.playbackUrl) URL.revokeObjectURL(this.playbackUrl); this.playbackUrl = null; }
    releaseStream() { this.stream?.getTracks().forEach(track => track.stop()); this.stream = null; }
    cleanup() { clearInterval(this.timer); this.releaseStream(); this.stopPlayback(); this.revokePlayback(); }
}
document.addEventListener("DOMContentLoaded", () => { window.voiceAssistant = new VoiceAssistant(); });
