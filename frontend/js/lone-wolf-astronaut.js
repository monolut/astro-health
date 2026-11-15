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
            else this.showUnavailable("Protocolul necesită API Mode pentru a încărca datele operaționale.");
        });
        if (window.apiService?.isApiMode) this.load();
        else this.showUnavailable("Protocolul necesită API Mode pentru a încărca datele operaționale.");
    }

    async load(message = "") {
        const state = document.getElementById("astronautProtocolStatus");
        if (!window.apiService?.isApiMode) {
            this.showUnavailable("Protocolul necesită API Mode pentru a încărca datele operaționale.");
            return;
        }
        if (state) state.textContent = "SE ÎNCARCĂ";
        try {
            this.data = await window.apiService.request("/astronauts/me/crew-protocol");
            this.render();
            if (state) state.textContent = this.data.operationalStatus.replaceAll("_", " ");
            const situation = document.getElementById("astronautCrewSituation");
            if (situation) situation.textContent = message || this.data.crewSituation;
        } catch (error) {
            this.showUnavailable(`Protocolul nu este disponibil momentan: ${error.message}`);
        }
    }

    showUnavailable(message) {
        const state = document.getElementById("astronautProtocolStatus");
        const situation = document.getElementById("astronautCrewSituation");
        if (state) state.textContent = "INDISPONIBIL";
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
            ? `${escape(metric.value)} ${escape(metric.unit)} · ${new Date(metric.measuredAt).toLocaleString("ro-RO")}`
            : "Indisponibil sau învechit";

        document.getElementById("astronautOperationalSummary").innerHTML = `
            <article><small>Disponibilitatea mea</small><strong>${data.availableForAdditionalDuties ? "Disponibil pentru evaluare" : "Nu sunt recomandate sarcini suplimentare"}</strong></article>
            <article><small>Volum curent de lucru</small><strong>${escape(data.workloadHours)} h</strong></article>
            <article><small>Oboseală</small><strong>${formatMetric(fatigue)}</strong></article>
            <article><small>Somn</small><strong>${formatMetric(sleep)}</strong></article>`;

        document.getElementById("astronautProtocolTasks").innerHTML = data.tasks?.length
            ? data.tasks.map(task => `<article class="astronaut-protocol-item"><strong>${escape(task.title)}</strong><span>${escape(task.priority)} · ${escape(task.estimatedHours)} h · ${escape(task.status)}</span>${task.requiredQualification ? `<small>Calificare necesară: ${escape(task.requiredQualification)}</small>` : ""}</article>`).join("")
            : "<p>Nu sunt înregistrate sarcini atribuite.</p>";

        document.getElementById("astronautScheduleUpdates").innerHTML = data.scheduleUpdates?.length
            ? data.scheduleUpdates.map(update => `<article class="astronaut-protocol-item"><strong>Program #${escape(update.scheduleId)} · ${escape(update.status)}</strong><small>${new Date(update.generatedAt).toLocaleString("ro-RO")}</small><p>${escape(update.explanation)}</p>${(update.changes || []).map(change => `<div class="astronaut-change"><strong>${escape(change.taskName)}</strong><span>${this.changeLabel(change)}</span><small>${escape(change.reason)}</small></div>`).join("")}${update.acknowledgedAt ? `<small>Revizuit: ${new Date(update.acknowledgedAt).toLocaleString("ro-RO")}</small>` : `<button class="dashboard-secondary-action" data-ack-schedule="${escape(update.scheduleId)}" type="button">Am revizuit actualizarea</button>`}</article>`).join("")
            : "<p>Nu există modificări personale de program care așteaptă revizuirea.</p>";

        document.querySelectorAll("[data-ack-schedule]").forEach(button => button.addEventListener("click", async () => {
            button.disabled = true;
            try {
                await window.apiService.request(`/astronauts/me/crew-protocol/schedules/${button.dataset.ackSchedule}/acknowledge`, {method: "POST", body: "{}"});
                await this.load("Am înregistrat confirmarea că ai văzut actualizarea; aceasta nu înseamnă aprobarea deciziei medicale sau operaționale.");
            } catch (error) {
                button.disabled = false;
                this.showUnavailable(`Confirmarea nu a putut fi înregistrată: ${error.message}`);
            }
        }));

        document.getElementById("astronautProtocolAlerts").innerHTML = data.alerts?.length
            ? data.alerts.map(alert => `<article class="astronaut-protocol-item"><strong>${escape(alert.title)}</strong><span>${escape(alert.severity)} · ${escape(alert.status)}</span><p>${escape(alert.description)}</p></article>`).join("")
            : "<p>Nu există alerte operaționale active.</p>";
        document.getElementById("astronautAIStatus").textContent = data.aiProviderStatus || "Starea furnizorului AI nu este disponibilă.";
    }

    changeLabel(change) {
        if (change.disposition === "POSTPONED") return "Sarcina a fost amânată.";
        if (change.previousAstronautId === this.data.astronautId && change.recommendedAstronautId !== this.data.astronautId) return "Această responsabilitate a fost scoasă din programul tău.";
        if (change.recommendedAstronautId === this.data.astronautId && change.previousAstronautId !== this.data.astronautId) return "Această sarcină ți-a fost atribuită recent.";
        return "Sarcina existentă rămâne în program.";
    }
}

document.addEventListener("DOMContentLoaded", () => { window.astronautCrewProtocol = new AstronautCrewProtocol(); });
