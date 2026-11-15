class AstronautCrewProtocol {
    constructor() {
        this.section = document.getElementById("astronautCrewProtocol");
        if (!this.section) return;

        const user = window.authService?.getCurrentUser?.();
        const role = String(user?.role || "").trim().toUpperCase().replace(/^ROLE_/, "");
        if (role !== "ASTRONAUT") {
            this.section.hidden = true;
            return;
        }

        this.section.hidden = false;
        window.addEventListener("astra:modechange", event => {
            if (event.detail?.apiMode) this.load();
            else this.showUnavailable("The protocol requires API Mode to load operational data.");
        });
        if (window.apiService?.isApiMode) this.load();
        else this.showUnavailable("The protocol requires API Mode to load operational data.");
    }

    async load(message = "") {
        const state = document.getElementById("astronautProtocolStatus");
        if (!window.apiService?.isApiMode) {
            this.showUnavailable("The protocol requires API Mode to load operational data.");
            return;
        }
        if (state) state.textContent = "LOADING";
        try {
            this.data = await window.apiService.request("/astronauts/me/crew-protocol");
            this.render();
            if (state) state.textContent = this.data.operationalStatus.replaceAll("_", " ");
            const situation = document.getElementById("astronautCrewSituation");
            if (situation) situation.textContent = message || this.data.crewSituation;
        } catch (error) {
            this.showUnavailable(`The protocol is currently unavailable: ${error.message}`);
        }
    }

    showUnavailable(message) {
        const state = document.getElementById("astronautProtocolStatus");
        const situation = document.getElementById("astronautCrewSituation");
        if (state) state.textContent = "UNAVAILABLE";
        if (situation) situation.textContent = message;
    }

    esc(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        }[character]));
    }

    render() {
        const data = this.data;
        const escape = value => this.esc(value);
        const fatigue = data.healthIndicators?.FATIGUE_LEVEL;
        const sleep = data.healthIndicators?.SLEEP_DURATION;
        const formatMetric = metric => metric?.fresh
            ? `${escape(metric.value)} ${escape(metric.unit)} · ${new Date(metric.measuredAt).toLocaleString("en-GB")}`
            : "Unavailable or stale";

        document.getElementById("astronautOperationalSummary").innerHTML = `
            <article><small>My availability</small><strong>${data.availableForAdditionalDuties ? "Available for evaluation" : "Additional duties are not recommended"}</strong></article>
            <article><small>Current workload</small><strong>${escape(data.workloadHours)} h</strong></article>
            <article><small>Fatigue</small><strong>${formatMetric(fatigue)}</strong></article>
            <article><small>Sleep</small><strong>${formatMetric(sleep)}</strong></article>`;

        document.getElementById("astronautProtocolTasks").innerHTML = data.tasks?.length
            ? data.tasks.map(task => `<article class="astronaut-protocol-item"><strong>${escape(task.title)}</strong><span>${escape(task.priority)} · ${escape(task.estimatedHours)} h · ${escape(task.status)}</span>${task.requiredQualification ? `<small>Required qualification: ${escape(task.requiredQualification)}</small>` : ""}</article>`).join("")
            : "<p>No assigned tasks recorded.</p>";

        document.getElementById("astronautScheduleUpdates").innerHTML = data.scheduleUpdates?.length
            ? data.scheduleUpdates.map(update => `<article class="astronaut-protocol-item"><strong>Schedule #${escape(update.scheduleId)} · ${escape(update.status)}</strong><small>${new Date(update.generatedAt).toLocaleString("en-GB")}</small><p>${escape(update.explanation)}</p>${(update.changes || []).map(change => `<div class="astronaut-change"><strong>${escape(change.taskName)}</strong><span>${this.changeLabel(change)}</span><small>${escape(change.reason)}</small></div>`).join("")}${update.acknowledgedAt ? `<small>Reviewed: ${new Date(update.acknowledgedAt).toLocaleString("en-GB")}</small>` : `<button class="dashboard-secondary-action" data-ack-schedule="${escape(update.scheduleId)}" type="button">I have reviewed the update</button>`}</article>`).join("")
            : "<p>No personal schedule changes awaiting review.</p>";

        document.querySelectorAll("[data-ack-schedule]").forEach(button => button.addEventListener("click", async () => {
            button.disabled = true;
            try {
                await window.apiService.request(`/astronauts/me/crew-protocol/schedules/${button.dataset.ackSchedule}/acknowledge`, {method: "POST", body: "{}"});
                await this.load("Confirmation that you have viewed the update has been recorded; this does not constitute approval of the medical or operational decision.");
            } catch (error) {
                button.disabled = false;
                this.showUnavailable(`Confirmation could not be recorded: ${error.message}`);
            }
        }));

        document.getElementById("astronautProtocolAlerts").innerHTML = data.alerts?.length
            ? data.alerts.map(alert => `<article class="astronaut-protocol-item"><strong>${escape(alert.title)}</strong><span>${escape(alert.severity)} · ${escape(alert.status)}</span><p>${escape(alert.description)}</p></article>`).join("")
            : "<p>No active operational alerts.</p>";
        document.getElementById("astronautAIStatus").textContent = data.aiProviderStatus || "AI provider status is unavailable.";
    }

    changeLabel(change) {
        if (change.disposition === "POSTPONED") return "The task has been postponed.";
        if (change.previousAstronautId === this.data.astronautId && change.recommendedAstronautId !== this.data.astronautId) return "This responsibility has been removed from your schedule.";
        if (change.recommendedAstronautId === this.data.astronautId && change.previousAstronautId !== this.data.astronautId) return "This task was recently assigned to you.";
        return "The existing task remains on the schedule.";
    }
}

document.addEventListener("DOMContentLoaded", () => { window.astronautCrewProtocol = new AstronautCrewProtocol(); });