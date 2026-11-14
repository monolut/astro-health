class AstroEventController extends EventTarget {
    constructor(api, {intervalMs = 60000} = {}) {
        super();
        this.api = api;
        this.intervalMs = intervalMs;
        this.started = false;
        this.busy = false;
        this.seen = new Set();
        this.notifications = [];
        this.sessionKey = `astro-companion-seen:${window.authService?.getCurrentUser()?.astronautId || "astronaut"}`;
        try { this.seen = new Set(JSON.parse(sessionStorage.getItem(this.sessionKey) || "[]")); } catch (_) { }
        this.onVisibility = () => { if (!document.hidden) this.poll(); };
        this.onLocalEvent = event => this.handleLocalEvent(event.detail);
    }
    start() {
        if (this.started || !this.api?.isApiMode) return;
        this.started = true;
        this.poll();
        this.timer = setInterval(() => { if (!document.hidden) this.poll(); }, this.intervalMs);
        document.addEventListener("visibilitychange", this.onVisibility);
        window.addEventListener("astro:app-event", this.onLocalEvent);
    }
    async poll() {
        if (this.busy || !this.api?.token()) return;
        this.busy = true;
        try {
            const [alerts, summaries, instructions, conversations] = await Promise.all([
                this.api.getAstronautAlerts(), this.api.getAIDailySummaries(),
                this.api.getAICareInstructions(), this.api.getConversations()
            ]);
            const records = [];
            for (const alert of Array.isArray(alerts) ? alerts : []) {
                if (alert.source === "SIMULATED" || alert.status === "RESOLVED") continue;
                const level = ["CRITICAL", "HIGH"].includes(alert.severity) ? "critical" :
                    alert.severity === "MEDIUM" ? "important" : "normal";
                records.push({id: `alert:${alert.id}`, type: "alert", level, alert,
                    text: `${alert.title}: ${alert.description || "A monitoring alert needs attention."}`});
            }
            const latestSummary = Array.isArray(summaries) ? summaries[0] : null;
            if (latestSummary) records.push({id: `summary:${latestSummary.id || latestSummary.date}`, type: "summary", level: "info", createdAt: latestSummary.generatedAt, text: `A health summary is ready for ${latestSummary.date}.`});
            for (const instruction of Array.isArray(instructions) ? instructions : []) {
                if (instruction.status === "ACTIVE") records.push({id: `instruction:${instruction.id}`, type: "instruction", level: "important", createdAt: instruction.confirmedAt, text: "A doctor instruction has been confirmed. Review it in your assistant panel."});
            }
            const firstConversation = Array.isArray(conversations) ? conversations[0] : null;
            if (firstConversation?.id) {
                const page = await this.api.getMessages(firstConversation.id, 0, 10);
                for (const message of page?.messages || []) {
                    if (message.senderRole === "DOCTOR" && !message.readAt) records.push({id: `doctor-message:${message.id}`, type: "doctor-message", level: "normal", createdAt: message.createdAt, text: "You have a message from your medical team."});
                }
            }
            const firstPoll = !this.hasPolled;
            this.hasPolled = true;
            records.sort((a, b) => ({critical: 0, important: 1, normal: 2, info: 3}[a.level] - {critical: 0, important: 1, normal: 2, info: 3}[b.level]));
            for (const record of records) {
                if (this.seen.has(record.id)) continue;
                this.remember(record.id);
                // Existing summaries and instructions are context; still surface active medical alerts.
                const recentOnFirstPoll = Number.isFinite(Date.parse(record.createdAt)) && Date.now() - Date.parse(record.createdAt) < 5 * 60 * 1000;
                if (firstPoll && record.level !== "critical" && !recentOnFirstPoll) continue;
                this.publish(record);
            }
            this.dispatchEvent(new CustomEvent("snapshot", {detail: {alerts, summaries, instructions}}));
        } catch (error) {
            this.dispatchEvent(new CustomEvent("unavailable", {detail: {message: error.message}}));
        } finally { this.busy = false; }
    }
    remember(id) {
        this.seen.add(id);
        try { sessionStorage.setItem(this.sessionKey, JSON.stringify([...this.seen].slice(-300))); } catch (_) { }
    }
    publish(record) {
        this.notifications.unshift(record);
        this.notifications = this.notifications.slice(0, 8);
        this.dispatchEvent(new CustomEvent("notification", {detail: record}));
    }
    handleLocalEvent(event) {
        if (!event?.type) return;
        const labels = {
            "check-in-saved": "Your health check-in was saved.",
            "exercise-saved": "Your exercise session was saved.",
            "measurement-saved": "Your measurement was saved."
        };
        if (labels[event.type]) this.publish({id: `local:${event.type}:${event.id || Date.now()}`, type: event.type, level: "info", text: labels[event.type]});
    }
    stop() {
        clearInterval(this.timer);
        document.removeEventListener("visibilitychange", this.onVisibility);
        window.removeEventListener("astro:app-event", this.onLocalEvent);
        this.started = false;
    }
}
window.AstroEventController = AstroEventController;
