class AstroAssistantPanel {
    static markup() {
        return `<section class="astro-panel" id="astro-panel" role="dialog" aria-labelledby="astro-panel-title" aria-modal="false" hidden>
            <header class="astro-panel__header"><span class="astro-panel__avatar" data-astro-avatar aria-hidden="true"></span><div class="astro-panel__identity"><span class="astro-eyebrow">ASTRO</span><h2 id="astro-panel-title">Your AI Health Companion</h2><span class="astro-panel__status" data-astro-status role="status"><i></i><span data-astro-status-text>Checking assistant…</span></span></div><button type="button" data-astro-minimize aria-label="Minimize ASTRO chat">−</button><button type="button" data-astro-close aria-label="Close ASTRO chat">×</button></header>
            <p class="astro-panel__connection" data-astro-connection role="status" hidden></p>
            <details class="astro-panel__extras"><summary>Quick questions &amp; recent updates</summary><div class="astro-panel__quick" aria-label="Quick questions"><button type="button" data-astro-question="What changed in my recent health records?">What changed?</button><button type="button" data-astro-question="Explain my latest health summary">Explain summary</button></div><div class="astro-panel__notifications" aria-live="polite"><strong>Recent updates</strong><div data-astro-notifications><span>No new updates.</span></div></div></details>
            <div class="astro-panel__conversation" data-astro-conversation aria-live="polite" aria-label="ASTRO conversation"></div>
            <form class="astro-panel__form" data-astro-form><label class="astro-visually-hidden" for="astro-question">Ask ASTRO</label><textarea id="astro-question" rows="2" maxlength="4000" placeholder="Ask about your health records…"></textarea><button type="submit" aria-label="Send question" disabled>↑</button></form>
            <div class="astro-panel__footer"><a href="ai.html#astro-chat" data-astro-full-chat>Open Full Chat <span aria-hidden="true">↗</span></a><details><summary>Preferences</summary><div class="astro-panel__preferences"><label><input type="checkbox" data-pref="enabled" aria-label="Enable ASTRO" checked> Enable ASTRO</label><label><input type="checkbox" data-pref="roaming" aria-label="Allow gentle ASTRO roaming" checked> Gentle roaming</label><label><input type="checkbox" data-pref="greetings" aria-label="Allow ASTRO greeting messages" checked> Greeting messages</label><label><input type="checkbox" data-pref="locked" aria-label="Lock ASTRO position"> Lock position</label><button type="button" data-pref-disable>Disable ASTRO</button><small>Sound is off; ASTRO uses visual messages only.</small></div></details></div>
        </section>`;
    }
    constructor(root, {setState, getNotifications, onPreferenceChange}) {
        this.root = root; this.setState = setState; this.getNotifications = getNotifications; this.onPreferenceChange = onPreferenceChange;
        this.node = root.querySelector("#astro-panel");
        document.body.appendChild(this.node);
        this.conversation = this.node.querySelector("[data-astro-conversation]");
        this.input = this.node.querySelector("#astro-question");
        this.form = this.node.querySelector("[data-astro-form]");
        this.isSending = false;
        this.setConnectionStatus("History loads when you open chat", "checking");
        const avatar = window.AstroCharacter?.markup?.().replace('id="astro-shell"', 'id="astro-panel-shell"').replaceAll('url(#astro-shell)', 'url(#astro-panel-shell)').replace('id="astro-body"', 'id="astro-panel-body"').replaceAll('url(#astro-body)', 'url(#astro-panel-body)').replace('id="astro-shadow"', 'id="astro-panel-shadow"').replaceAll('url(#astro-shadow)', 'url(#astro-panel-shadow)');
        if (avatar) this.node.querySelector("[data-astro-avatar]").innerHTML = avatar;
        window.addEventListener("resize", () => this.place());
        this.localMode = !window.apiService?.isApiMode;
        window.addEventListener("astra:modechange", () => this.updateMode());
        if (this.localMode) {
            const status = this.node.querySelector("[data-astro-connection]");
            status.hidden = false;
            status.textContent = "Local mode · conversation does not use the database or access clinical records.";
            this.setConnectionStatus("Local demo", "ready");
            this.node.querySelector("[data-astro-full-chat]").textContent = "Open ASTRO chat ↗";
        } else if (!window.apiService?.token()) {
            const status = this.node.querySelector("[data-astro-connection]");
            status.hidden = false;
            status.textContent = "Connect to the backend to chat with your personal clinical data.";
            this.setConnectionStatus("Sign-in required", "offline");
            this.input.disabled = true;
            this.form.querySelector("button[type=submit]").disabled = true;
            this.node.querySelectorAll("[data-astro-question]").forEach(button => { button.disabled = true; });
        }
        this.bind();
        this.form.querySelector("button[type=submit]").disabled = true;
    }
    bind() {
        this.node.querySelector("[data-astro-close]").addEventListener("click", () => this.close());
        this.node.querySelector("[data-astro-minimize]").addEventListener("click", () => window.dispatchEvent(new Event("astro:minimize")));
        this.node.querySelectorAll("[data-astro-question]").forEach(button => button.addEventListener("click", () => { this.input.value = button.dataset.astroQuestion; this.send(); }));
        this.form.addEventListener("submit", event => { event.preventDefault(); this.send(); });
        this.input.addEventListener("keydown", event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); this.send(); } });
        this.input.addEventListener("input", () => {
            this.input.style.height = "auto"; this.input.style.height = `${Math.min(this.input.scrollHeight, 132)}px`;
            this.form.querySelector("button[type=submit]").disabled = !this.input.value.trim() || this.isSending;
            if (!this.isSending && this.root.classList.contains("astro-panel-open")) this.setState(this.input.value.trim() ? "listening" : "idle");
        });
        this.node.querySelector("[data-astro-full-chat]").addEventListener("click", event => {
            if (this.isSending) { event.preventDefault(); this.setConnectionStatus("Wait for the current reply before opening full chat", "thinking"); return; }
            try { if (this.input.value.trim()) sessionStorage.setItem("astro_ai_draft", this.input.value); }
            catch (_) { /* Navigation still opens the shared persisted conversation. */ }
        });
        this.node.querySelectorAll("[data-pref]").forEach(input => input.addEventListener("change", () => this.onPreferenceChange(input.dataset.pref, input.checked)));
        this.node.querySelector("[data-pref-disable]").addEventListener("click", () => { this.onPreferenceChange("enabled", false); this.close(); });
        this.node.querySelector(".astro-panel__footer summary").addEventListener("click", () => this.syncPreferences());
    }
    updateMode() {
        this.localMode = !window.apiService?.isApiMode;
        const connection = this.node.querySelector("[data-astro-connection]");
        const submit = this.form.querySelector("button[type=submit]");
        if (this.localMode) {
            connection.hidden = false;
            connection.textContent = "Local mode · conversation does not use the database or access clinical records.";
            this.setConnectionStatus("Local demo", "ready");
            this.node.querySelector("[data-astro-full-chat]").textContent = "Open ASTRO chat ↗";
            this.input.disabled = false;
            this.node.querySelectorAll("[data-astro-question]").forEach(button => { button.disabled = false; });
            if (!this.conversation.children.length) this.loadHistory();
            submit.disabled = !this.input.value.trim() || this.isSending;
        } else if (!window.apiService?.token()) {
            connection.hidden = false;
            connection.textContent = "Connect to the backend to chat with your personal clinical data.";
            this.setConnectionStatus("Sign-in required", "offline");
            this.input.disabled = true; submit.disabled = true;
            this.node.querySelectorAll("[data-astro-question]").forEach(button => { button.disabled = true; });
        } else {
            connection.hidden = true;
            this.node.querySelector("[data-astro-full-chat]").textContent = "Open Full Chat ↗";
            this.input.disabled = false;
            this.node.querySelectorAll("[data-astro-question]").forEach(button => { button.disabled = false; });
            this.setConnectionStatus("History loads when you open chat", "checking");
            submit.disabled = !this.input.value.trim() || this.isSending;
        }
    }
    syncPreferences(preferences = {}) {
        this.node.querySelectorAll("[data-pref]").forEach(input => {
            const key = input.dataset.pref;
            input.checked = preferences[key] ?? (key === "enabled" || key === "roaming" || key === "greetings");
        });
    }
    async open() {
        this.node.hidden = false;
        this.place();
        this.renderNotifications(this.getNotifications());
        await this.loadHistory();
        if (this.isSending) {
            this.setConnectionStatus("Thinking…", "thinking"); this.setState("thinking");
            if (!this.pendingNode?.isConnected) this.showPending();
        }
    }
    place() {
        if (this.node.hidden) return;
        const anchor = this.root.getBoundingClientRect();
        const mobile = innerWidth <= 700;
        const panelWidth = Math.min(mobile ? innerWidth - 16 : 460, innerWidth - 24);
        const panelHeight = this.node.offsetHeight || Math.min(mobile ? innerHeight - 20 : innerHeight * 0.8, innerHeight - 24);
        const left = mobile ? 8 : anchor.left + anchor.width / 2 < innerWidth / 2 ? 12 : innerWidth - panelWidth - 12;
        let top = anchor.top > innerHeight / 2 ? anchor.top - panelHeight - 12 : anchor.bottom + 12;
        top = Math.max(mobile ? 8 : 12, Math.min(top, innerHeight - panelHeight - (mobile ? 8 : 12)));
        this.node.style.left = `${Math.max(mobile ? 8 : 12, left)}px`;
        this.node.style.top = `${top}px`;
    }
    close() { this.node.hidden = true; this.input.blur(); window.dispatchEvent(new Event("astro:panel-close")); this.root.querySelector(".astro-trigger").focus(); }
    renderNotifications(notifications = []) {
        const container = this.node.querySelector("[data-astro-notifications]");
        container.replaceChildren();
        if (!notifications.length) { container.textContent = "No new updates."; return; }
        notifications.slice(0, 4).forEach(item => { const line = document.createElement("button"); line.type = "button"; line.className = "astro-notification"; line.textContent = item.text; line.addEventListener("click", () => { if (item.type === "alert") window.location.href = "alerts.html"; else if (item.type === "instruction" || item.type === "summary") window.location.href = "ai.html"; else if (item.type === "doctor-message") window.location.href = "messages.html"; }); container.appendChild(line); });
    }
    async loadHistory() {
        if (this.localMode) {
            if (!this.conversation.children.length) this.renderSystemMessage("Hi! I'm ASTRO in local mode. I can explain the app's features, though I cannot see your clinical data. This conversation only exists while the page remains open.");
            return;
        }
        if (!window.apiService?.isApiMode || !window.apiService.token()) return;
        try {
            const messages = await window.apiService.getAIAssistantHistory();
            if (this.isSending) { this.historyRefreshPending = true; return; }
            this.conversation.replaceChildren();
            messages.slice(-30).forEach(message => this.renderMessage(message.speaker === "ASTRONAUT" ? "you" : "astro", message.content, message.createdAt));
            const latest = [...messages].reverse().find(message => message.speaker === "ASSISTANT");
            if (latest?.modelVersion) this.setConnectionStatus(`Last reply used ${latest.modelVersion} · live status unverified`, "checking");
            else if (latest) this.setConnectionStatus("Last reply did not confirm local model availability", "offline");
            else this.setConnectionStatus("History available · runtime checks on reply", "checking");
            if (!messages.length) this.renderSystemMessage("Hi, I’m ASTRO. Ask about your recorded symptoms, measurements, or doctor recommendations.");
        } catch (_) {
            this.setConnectionStatus("Could not load assistant history", "offline");
            if (!this.conversation.children.length) this.renderSystemMessage("Assistant history is temporarily unavailable. You can still try sending a question.");
        }
    }
    setConnectionStatus(text, state) {
        const status = this.node.querySelector("[data-astro-status]");
        status.dataset.status = state;
        this.node.querySelector("[data-astro-status-text]").textContent = text;
    }
    renderSystemMessage(content) {
        const item = document.createElement("p"); item.className = "astro-chat-line astro astro-chat-line--system"; item.textContent = content; this.conversation.appendChild(item);
    }
    showPending() {
        const waiting = document.createElement("div"); waiting.className = "astro-chat-line astro astro-chat-line--pending"; waiting.setAttribute("role", "status"); waiting.innerHTML = '<span class="astro-thinking-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>ASTRO is reviewing the available records…</span>';
        this.pendingNode = waiting; this.conversation.appendChild(waiting); this.conversation.scrollTop = this.conversation.scrollHeight; return waiting;
    }
    renderMessage(speaker, content, createdAt) {
        const item = document.createElement("article"); item.className = `astro-chat-line ${speaker}`;
        const label = document.createElement("strong"); label.textContent = speaker === "you" ? "You" : "ASTRO";
        const text = document.createElement("span"); text.textContent = content;
        const meta = document.createElement("div"); meta.className = "astro-chat-line__meta";
        const time = document.createElement("time"); time.dateTime = createdAt || ""; time.textContent = createdAt ? new Intl.DateTimeFormat(undefined, {hour: "2-digit", minute: "2-digit"}).format(new Date(createdAt)) : "";
        meta.append(label, time); item.append(meta, text); this.conversation.appendChild(item); this.conversation.scrollTop = this.conversation.scrollHeight;
    }
    async send() {
        const question = this.input.value.trim();
        if (!question || this.isSending || (!this.localMode && (!window.apiService?.isApiMode || !window.apiService.token()))) return;
        this.isSending = true;
        this.input.value = ""; this.input.style.height = "auto"; this.renderMessage("you", question, new Date().toISOString()); this.setState("listening");
        const send = this.form.querySelector("button[type=submit]"); send.disabled = true;
        this.setConnectionStatus("Thinking…", "thinking"); this.setState("thinking");
        const waiting = this.showPending();
        try {
            if (this.localMode) {
                const reply = window.AstroLocalKnowledge?.reply(question) || "Local ASTRO is available for general explanations without access to clinical data.";
                waiting.remove(); this.pendingNode?.remove(); this.renderMessage("astro", reply);
                this.setConnectionStatus("Local demo · no database", "ready"); this.setState("talking");
                return;
            }
            const reply = await window.apiService.sendAIAssistantMessage(question);
            waiting.remove(); this.pendingNode?.remove(); this.renderMessage("astro", reply.assistantMessage?.content || "No response was returned.", reply.assistantMessage?.createdAt);
            this.setConnectionStatus(reply.assistantMessage?.modelVersion ? `Connected · ${reply.assistantMessage.modelVersion}` : "Backend replied · local model unavailable", reply.assistantMessage?.modelVersion ? "ready" : "offline");
            this.setState("talking");
            if (reply.trendNotice) window.dispatchEvent(new CustomEvent("astro:notification", {detail: {text: reply.trendNotice, level: "important"}}));
        } catch (error) {
            waiting.remove(); this.pendingNode?.remove(); this.renderMessage("astro", `I couldn’t reach the assistant: ${error.message}`); this.setConnectionStatus("Assistant unavailable", "offline"); this.setState("concerned");
        } finally {
            this.isSending = false; this.pendingNode = null; send.disabled = !this.input.value.trim(); if (!this.node.hidden) this.input.focus();
            if (this.historyRefreshPending) { this.historyRefreshPending = false; this.loadHistory(); }
            setTimeout(() => { if (!this.isSending && !this.input.value.trim()) this.setState("idle"); }, 2800);
        }
    }
}
window.AstroAssistantPanel = AstroAssistantPanel;