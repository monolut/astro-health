class AIVoiceConversation {
    constructor() {
        this.mode = "message";
        this.isReady = false;
        this.recorder = null;
        this.stream = null;
        this.chunks = [];
        this.audio = null;
        this.audioUrl = null;
        this.audioBase64 = null;
        this.isSending = false;
        this.maxRecordMs = 120_000;
        this.maxRecordTimer = null;
        this.isClosing = false;
        this.recordButton = document.getElementById("voiceRecordToggle");
        this.recordLabel = document.getElementById("voiceRecordLabel");
        this.statusNode = document.getElementById("voiceStatus");
        this.runtimeChip = document.getElementById("voiceRuntimeChip");
        this.interruptButton = document.getElementById("voiceInterrupt");
        this.playAgainButton = document.getElementById("voicePlayAgain");
        this.bind();
        this.checkAvailability();
    }

    bind() {
        document.getElementById("voiceModeMessage")?.addEventListener("click", () => this.setMode("message"));
        document.getElementById("voiceModeLive")?.addEventListener("click", () => this.setMode("live"));
        this.recordButton?.addEventListener("click", () => this.recorder ? this.stopRecording() : this.startRecording());
        this.interruptButton?.addEventListener("click", () => this.stopPlayback(true));
        this.playAgainButton?.addEventListener("click", () => this.playLatest());
        window.addEventListener("beforeunload", () => {
            this.isClosing = true;
            window.clearTimeout(this.maxRecordTimer);
            this.recorder?.stop();
            this.recorder = null;
            this.releaseStream();
            this.stopPlayback(false);
        });
    }

    async checkAvailability() {
        const user = window.authService?.getCurrentUser();
        if (!window.apiService?.isApiMode || user?.role !== "ASTRONAUT") {
            this.setStatus("Conversația vocală necesită un astronaut autentificat în modul API.");
            this.setRuntime("Necesită sesiune de astronaut");
            return;
        }
        if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
            this.setStatus("Acest browser nu oferă înregistrare audio. Încearcă Firefox sau Safari actualizat pe localhost.");
            this.setRuntime("Microfon indisponibil");
            return;
        }
        try {
            const state = await window.apiService.getAIVoiceStatus();
            this.isReady = Boolean(state?.speechReady);
            this.setRuntime(this.isReady ? "Whisper · Piper gata" : "Serviciile vocale nu sunt gata");
            this.setStatus(this.isReady
                ? "Alege un mod, înregistrează, apoi apasă din nou pentru a trimite. Live folosește schimburi pe rând."
                : [state?.whisperMessage, state?.audioConverterMessage, state?.piperMessage].filter(Boolean).join(" · ") || "Verifică serviciile vocale locale.");
            this.recordButton.disabled = !this.isReady;
        } catch (error) {
            this.setRuntime("Backend indisponibil");
            this.setStatus(`Nu s-au putut verifica serviciile vocale: ${error.message}`);
        }
    }

    setMode(mode) {
        if (this.recorder || this.isSending || this.audio && !this.audio.paused) return;
        this.mode = mode;
        document.getElementById("voiceModeMessage").setAttribute("aria-pressed", String(mode === "message"));
        document.getElementById("voiceModeLive").setAttribute("aria-pressed", String(mode === "live"));
        this.setStatus(mode === "live"
            ? "Conversație live pe rând: înregistrează și trimite o întrebare, ascultă ASTRO, apoi începe următoarea tură."
            : "Înregistrează un mesaj vocal. ASTRO va răspunde în text și cu voce.");
    }

    async startRecording() {
        if (!this.isReady || this.isSending) return;
        if (this.audio && !this.audio.paused) this.stopPlayback(false);
        if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
            this.setStatus("Înregistrarea audio nu este acceptată de acest browser sau această origine.");
            return;
        }
        try {
            this.stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true, autoGainControl: true}});
            const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find(type => MediaRecorder.isTypeSupported(type));
            this.recorder = mimeType ? new MediaRecorder(this.stream, {mimeType}) : new MediaRecorder(this.stream);
            this.chunks = [];
            this.recorder.addEventListener("dataavailable", event => { if (event.data?.size) this.chunks.push(event.data); });
            this.recorder.addEventListener("stop", () => this.onRecordingStopped(), {once: true});
            this.recorder.start(500);
            this.recordButton.classList.add("is-recording");
            this.recordLabel.textContent = "Oprește și trimite";
            document.querySelectorAll(".voice-mode-switch button").forEach(button => button.disabled = true);
            this.setStatus("Înregistrez… apasă din nou când ai terminat.");
            if (window.aiCompanion?.setRobotState) window.aiCompanion.setRobotState("listening", "Ascult înregistrarea ta.");
            this.maxRecordTimer = window.setTimeout(() => this.stopRecording(), this.maxRecordMs);
        } catch (error) {
            this.releaseStream();
            this.setStatus(error?.name === "NotAllowedError"
                ? "Accesul la microfon a fost refuzat. Permite microfonul pentru localhost în setările browserului."
                : `Nu am putut porni microfonul: ${error.message || "verifică dispozitivul și permisiunile"}.`);
        }
    }

    stopRecording() {
        if (!this.recorder || this.recorder.state === "inactive") return;
        window.clearTimeout(this.maxRecordTimer);
        this.recorder.stop();
        this.recorder = null;
        this.recordButton.classList.remove("is-recording");
        this.recordLabel.textContent = "Se procesează…";
        this.recordButton.disabled = true;
        document.querySelectorAll(".voice-mode-switch button").forEach(button => button.disabled = false);
        this.releaseStream();
    }

    releaseStream() {
        this.stream?.getTracks().forEach(track => track.stop());
        this.stream = null;
    }

    async onRecordingStopped() {
        const type = this.chunks[0]?.type || "audio/webm";
        const blob = new Blob(this.chunks, {type});
        this.chunks = [];
        this.releaseStream();
        if (this.isClosing) return;
        if (!blob.size) {
            this.recordButton.disabled = !this.isReady;
            this.recordLabel.textContent = "Înregistrează mesajul";
            this.setStatus("Înregistrarea a fost goală. Încearcă din nou.");
            return;
        }
        await this.submitVoiceTurn(blob);
    }

    async submitVoiceTurn(blob) {
        this.isSending = true;
        this.recordButton.disabled = true;
        this.recordLabel.textContent = "Procesez vocea…";
        this.setStatus("Transcriu local și aștept răspunsul lui ASTRO…");
        if (window.aiCompanion?.setRobotState) window.aiCompanion.setRobotState("thinking", "Transcriu mesajul și pregătesc un răspuns.");
        const pending = window.aiCompanion?.renderPending?.();
        try {
            const result = await window.apiService.sendAIVoiceMessage(blob);
            pending?.remove();
            const reply = result?.reply;
            if (!reply?.assistantMessage?.content) throw new Error("Backendul nu a returnat răspunsul ASTRO.");
            window.aiCompanion?.renderMessage?.("ASTRONAUT", result.transcript, reply.astronautMessage?.createdAt || new Date().toISOString());
            window.aiCompanion?.renderMessage?.("ASSISTANT", reply.assistantMessage.content, reply.assistantMessage.createdAt || new Date().toISOString());
            window.aiCompanion?.scrollChat?.();
            if (reply.assistantMessage.modelVersion) window.aiCompanion?.setText?.("runtimeModel", `Modelă: ${reply.assistantMessage.modelVersion}`);
            this.audioBase64 = result.audioBase64 || null;
            this.setStatus(reply.trendNotice
                ? `Transcriere salvată. Răspunsul include o observație: ${reply.trendNotice}`
                : this.mode === "live" ? "ASTRO a răspuns. Poți începe următoarea tură când ești gata." : "Mesajul vocal a fost răspuns. Poți reda vocea din nou sau continua în text.");
            if (this.audioBase64) await this.playLatest();
            else this.setStatus("Textul a fost salvat, dar serviciul Piper nu a returnat audio.");
        } catch (error) {
            pending?.remove();
            if (error?.name !== "AbortError") {
                window.aiCompanion?.renderError?.(`Vocea ASTRO: ${error.message}`);
                this.setStatus(`Nu s-a putut finaliza mesajul vocal: ${error.message}`);
                if (window.aiCompanion?.setRobotState) window.aiCompanion.setRobotState("concerned", "Serviciul vocal nu a putut procesa mesajul.");
            }
        } finally {
            this.isSending = false;
            this.recordButton.disabled = !this.isReady;
            this.recordLabel.textContent = this.mode === "live" ? "Înregistrează următoarea tură" : "Înregistrează alt mesaj";
            window.aiCompanion?.updateSendButton?.();
        }
    }

    async playLatest() {
        if (!this.audioBase64) return;
        this.stopPlayback(false);
        const bytes = Uint8Array.from(atob(this.audioBase64), character => character.charCodeAt(0));
        this.audioUrl = URL.createObjectURL(new Blob([bytes], {type: "audio/wav"}));
        this.audio = new Audio(this.audioUrl);
        this.audio.addEventListener("ended", () => this.finishPlayback());
        this.audio.addEventListener("error", () => {
            this.finishPlayback();
            this.setStatus("Textul este gata. Apasă «Redă răspunsul» pentru a încerca audio din nou.");
        }, {once: true});
        this.playAgainButton.hidden = false;
        this.interruptButton.hidden = false;
        try {
            await this.audio.play();
            this.setStatus("ASTRO vorbește… poți apăsa «Oprește vocea ASTRO» oricând.");
            if (window.aiCompanion?.setRobotState) window.aiCompanion.setRobotState("talking", "ASTRO îți răspunde vocal.");
        } catch (_) {
            this.finishPlayback();
            this.setStatus("Textul este gata. Apasă «Redă răspunsul» pentru a porni vocea ASTRO.");
        }
    }

    stopPlayback(interrupted) {
        if (this.audio) {
            this.audio.pause();
            try { this.audio.currentTime = 0; } catch (_) { }
            this.audio = null;
        }
        if (this.audioUrl) URL.revokeObjectURL(this.audioUrl);
        this.audioUrl = null;
        this.interruptButton.hidden = true;
        if (interrupted) {
            this.setStatus(this.mode === "live" ? "Vocea ASTRO a fost oprită. Poți răspunde sau începe o nouă tură." : "Vocea ASTRO a fost oprită.");
            if (window.aiCompanion?.setRobotState) window.aiCompanion.setRobotState("listening", "Am oprit vocea. Sunt gata să te ascult.");
        }
    }

    finishPlayback() {
        this.stopPlayback(false);
        this.playAgainButton.hidden = !this.audioBase64;
        if (window.aiCompanion?.setRobotState) window.aiCompanion.setRobotState("idle");
        if (this.mode === "live") this.setStatus("ASTRO a terminat. Apasă «Înregistrează următoarea tură» pentru a continua conversația.");
    }

    setStatus(message) { if (this.statusNode) this.statusNode.textContent = message; }
    setRuntime(message) { if (this.runtimeChip) this.runtimeChip.textContent = message; }
}

document.addEventListener("DOMContentLoaded", () => { window.astroVoiceConversation = new AIVoiceConversation(); });
