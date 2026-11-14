class AstroAssistantPanel {
    static markup() {
        return `<section class="astro-panel" id="astro-panel" role="dialog" aria-labelledby="astro-panel-title" aria-modal="false" hidden>
            <header class="astro-panel__header"><div><span class="astro-eyebrow">ASTRO · ONBOARD COMPANION</span><h2 id="astro-panel-title">Ready to help</h2></div><button type="button" data-astro-minimize aria-label="Minimize ASTRO panel">−</button><button type="button" data-astro-close aria-label="Close ASTRO panel">×</button></header>
            <p class="astro-panel__welcome">Hi, I’m ASTRO. I can explain your recorded monitoring changes and help you navigate AstroHealth.</p>
            <p class="astro-panel__notice">I share recorded observations, not diagnoses. Doctor instructions are labeled separately.</p>
            <p class="astro-panel__connection" data-astro-connection role="status" hidden></p>
            <div class="astro-panel__quick" aria-label="Quick questions"><button type="button" data-astro-question="What changed in my recent health records?">What changed?</button><button type="button" data-astro-question="Explain my latest health summary">Explain summary</button></div>
            <div class="astro-panel__notifications" aria-live="polite"><strong>Recent updates</strong><div data-astro-notifications><span>No new updates.</span></div></div>
            <div class="astro-panel__conversation" data-astro-conversation aria-live="polite"></div>
            <form class="astro-panel__form" data-astro-form><label class="astro-visually-hidden" for="astro-question">Ask ASTRO</label><textarea id="astro-question" rows="2" maxlength="2000" placeholder="Ask about your recorded changes…"></textarea><button type="submit" aria-label="Send question">↑</button></form>
            <div class="astro-panel__footer"><a href="ai.html">Open full AI assistant →</a><details><summary>Preferences</summary><div class="astro-panel__preferences"><label><input type="checkbox" data-pref="enabled" aria-label="Enable ASTRO" checked> Enable ASTRO</label><label><input type="checkbox" data-pref="roaming" aria-label="Allow gentle ASTRO roaming" checked> Gentle roaming</label><label><input type="checkbox" data-pref="greetings" aria-label="Allow ASTRO greeting messages" checked> Greeting messages</label><label><input type="checkbox" data-pref="locked" aria-label="Lock ASTRO position"> Lock position</label><button type="button" data-pref-disable>Disable ASTRO</button><small>Sound is off; ASTRO uses visual messages only.</small></div></details></div>
        </section>`;
    }
    constructor(root, {setState, getNotifications, onPreferenceChange}) {
        this.root = root; this.setState = setState; this.getNotifications = getNotifications; this.onPreferenceChange = onPreferenceChange;
        this.node = root.querySelector("#astro-panel");
        document.body.appendChild(this.node);
        this.conversation = this.node.querySelector("[data-astro-conversation]");
        this.input = this.node.querySelector("#astro-question");
        this.form = this.node.querySelector("[data-astro-form]");
        window.addEventListener("resize", () => this.place());
        if (!window.apiService?.isApiMode || !window.apiService.token()) {
            const status = this.node.querySelector("[data-astro-connection]");
            status.hidden = false;
            status.textContent = "The local AI assistant needs an authenticated AstroHealth backend session. Demo mode does not generate medical answers.";
            this.input.disabled = true;
            this.form.querySelector("button[type=submit]").disabled = true;
            this.node.querySelectorAll("[data-astro-question]").forEach(button => { button.disabled = true; });
        }
        this.bind();
    }
    bind() {
        this.node.querySelector("[data-astro-close]").addEventListener("click", () => this.close());
        this.node.querySelector("[data-astro-minimize]").addEventListener("click", () => window.dispatchEvent(new Event("astro:minimize")));
        this.node.querySelectorAll("[data-astro-question]").forEach(button => button.addEventListener("click", () => { this.input.value = button.dataset.astroQuestion; this.send(); }));
        this.form.addEventListener("submit", event => { event.preventDefault(); this.send(); });
        this.input.addEventListener("keydown", event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); this.send(); } });
        this.node.querySelectorAll("[data-pref]").forEach(input => input.addEventListener("change", () => this.onPreferenceChange(input.dataset.pref, input.checked)));
        this.node.querySelector("[data-pref-disable]").addEventListener("click", () => { this.onPreferenceChange("enabled", false); this.close(); });
        this.node.querySelector("summary").addEventListener("click", () => this.syncPreferences());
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
    }
    place() {
        if (this.node.hidden) return;
        const anchor = this.root.getBoundingClientRect();
        const panelWidth = Math.min(360, innerWidth - 24);
        const panelHeight = this.node.offsetHeight || Math.min(570, innerHeight - 24);
        const left = anchor.left + anchor.width / 2 < innerWidth / 2 ? 12 : innerWidth - panelWidth - 12;
        let top = anchor.top > innerHeight / 2 ? anchor.top - panelHeight - 12 : anchor.bottom + 12;
        top = Math.max(12, Math.min(top, innerHeight - panelHeight - 12));
        this.node.style.left = `${Math.max(12, left)}px`;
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
        if (!window.apiService?.isApiMode || !window.apiService.token()) return;
        try {
            const messages = await window.apiService.getAIAssistantHistory();
            this.conversation.replaceChildren();
            messages.slice(-6).forEach(message => this.renderMessage(message.speaker === "ASTRONAUT" ? "you" : "astro", message.content));
        } catch (_) { /* Keep the panel useful if history is temporarily unavailable. */ }
    }
    renderMessage(speaker, content) {
        const item = document.createElement("p"); item.className = `astro-chat-line ${speaker}`;
        const label = document.createElement("strong"); label.textContent = speaker === "you" ? "You" : "ASTRO";
        const text = document.createElement("span"); text.textContent = content;
        item.append(label, text); this.conversation.appendChild(item); this.conversation.scrollTop = this.conversation.scrollHeight;
    }
    async send() {
        const question = this.input.value.trim();
        if (!question || !window.apiService?.isApiMode || !window.apiService.token()) return;
        this.input.value = ""; this.renderMessage("you", question); this.setState("thinking");
        const send = this.form.querySelector("button[type=submit]"); send.disabled = true;
        const waiting = document.createElement("p"); waiting.className = "astro-chat-line astro"; waiting.textContent = "ASTRO is reviewing the available records…"; this.conversation.appendChild(waiting);
        try {
            const reply = await window.apiService.sendAIAssistantMessage(question);
            waiting.remove(); this.renderMessage("astro", reply.assistantMessage?.content || "No response was returned.");
            this.setState("talking");
            window.dispatchEvent(new CustomEvent("astro:speech", {detail: {text: reply.assistantMessage?.content || "No response was returned.", state: "talking"}}));
            if (reply.trendNotice) window.dispatchEvent(new CustomEvent("astro:notification", {detail: {text: reply.trendNotice, level: "important"}}));
        } catch (error) {
            waiting.remove(); this.renderMessage("astro", `I couldn’t reach the local assistant: ${error.message}`); this.setState("concerned");
        } finally { send.disabled = false; this.input.focus(); }
    }
}
window.AstroAssistantPanel = AstroAssistantPanel;
