class EmergencyManager {
    constructor() {
        this.user = window.authService?.getCurrentUser() || null;
        this.astronautId = this.resolveAstronautId();
        this.incidents = [];
        this.metricSnapshot = [];
        this.init();
    }

    async init() {
        document.getElementById("incidentForm")?.addEventListener("submit", event => {
            event.preventDefault();
            this.saveIncident();
        });
        document.getElementById("refreshMedicalContext")?.addEventListener("click", () => this.loadMedicalContext());
        document.getElementById("incidentHistoryList")?.addEventListener("click", event => {
            const button = event.target.closest("[data-copy-incident]");
            if (button) this.copyIncident(button.dataset.copyIncident, button);
        });
        window.addEventListener("astraUserChanged", () => {
            this.user = window.authService?.getCurrentUser() || null;
            this.astronautId = this.resolveAstronautId();
            this.loadIncidents();
            this.loadMedicalContext();
        });
        this.loadIncidents();
        await this.loadMedicalContext();
    }

    resolveAstronautId() {
        if (window.apiService?.isApiMode) return this.user?.role === "ASTRONAUT" && this.user?.astronautId ? String(this.user.astronautId) : null;
        const demoPerson = DEMO_DATA?.astronauts?.find(person => person.userId === this.user?.id || person.id === this.user?.id);
        return demoPerson?.id || null;
    }

    get storageKey() { return `${"astra_emergency_incidents"}_${this.astronautId || this.user?.id || "local"}`; }

    async loadMedicalContext() {
        const source = document.getElementById("medicalContextSource");
        const container = document.getElementById("relevantMedicalInfoBox");
        if (!source || !container) return;
        source.removeAttribute("data-state");
        container.innerHTML = '<div class="emergency-empty">Loading latest available values…</div>';

        if (window.apiService?.isApiMode) {
            if (!this.astronautId) {
                this.metricSnapshot = [];
                source.dataset.state = "error";
                source.textContent = "No astronaut profile is associated with this account. Another person's data is not displayed.";
                container.innerHTML = '<div class="emergency-empty">No personal data is available for this account.</div>';
                return;
            }
            try {
                const metrics = await window.apiService.getMetrics(this.astronautId);
                this.metricSnapshot = this.latestMetrics(metrics || []);
                source.textContent = `Source: ASTRA medical database · ${this.metricSnapshot.length} recent indicators found. Verify the timestamp and source of each value.`;
                this.renderMedicalContext(this.metricSnapshot, false);
            } catch (error) {
                this.metricSnapshot = [];
                source.dataset.state = "error";
                source.textContent = `API data is unavailable: ${error.message}`;
                container.innerHTML = '<div class="emergency-empty">Unavailable data was not replaced with demo values. Consult the official mission record.</div>';
            }
            return;
        }

        const demoVitals = DEMO_DATA?.vitals?.[this.astronautId];
        if (!demoVitals) {
            this.metricSnapshot = [];
            source.dataset.state = "demo";
            source.textContent = "DEMO mode · no demo profile is associated with this account.";
            container.innerHTML = '<div class="emergency-empty">No values are available in this demo profile.</div>';
            return;
        }
        this.metricSnapshot = this.demoMetrics(demoVitals);
        source.dataset.state = "demo";
        source.textContent = "DEMO · simulated values from the local demo dataset; these are not live measurements and have no individual timestamp.";
        this.renderMedicalContext(this.metricSnapshot, true);
    }

    latestMetrics(metrics) {
        const latest = new Map();
        [...metrics].sort((a, b) => new Date(b.measuredAt || b.createdAt || 0) - new Date(a.measuredAt || a.createdAt || 0)).forEach(metric => {
            if (!latest.has(metric.metricType)) latest.set(metric.metricType, metric);
        });
        return [...latest.values()].slice(0, 8).map(metric => ({
            label: this.metricLabel(metric.metricType),
            value: metric.value,
            unit: metric.unit || "",
            measuredAt: metric.measuredAt || metric.createdAt || null,
            source: this.sourceLabel(metric.source),
            demo: String(metric.source || "").toUpperCase().includes("SIMULAT")
        }));
    }

    demoMetrics(vitals) {
        const fields = [
            ["Heart rate", vitals.heartRate], ["Oxygen saturation", vitals.spo2],
            ["Temperature", vitals.temperature], ["Blood pressure", vitals.bloodPressure],
            ["Bone density", vitals.boneDensity], ["Respiratory rate", vitals.respiratoryRate]
        ];
        return fields.filter(([, item]) => item).map(([label, item]) => ({label, value: item.value, unit: item.unit || "", source: "DEMO", measuredAt: null, demo: true}));
    }

    metricLabel(type) {
        return ({HEART_RATE: "Heart rate", SPO2: "Oxygen saturation", OXYGEN_SATURATION: "Oxygen saturation", BODY_TEMPERATURE: "Temperature", TEMPERATURE: "Temperature", BLOOD_PRESSURE_SYSTOLIC: "Blood pressure · systolic", BLOOD_PRESSURE_DIASTOLIC: "Blood pressure · diastolic", RESPIRATORY_RATE: "Respiratory rate", BONE_DENSITY: "Bone density", GLUCOSE: "Blood glucose", SLEEP_DURATION: "Sleep duration"})[type] || String(type || "Indicator").replaceAll("_", " ");
    }

    sourceLabel(source) {
        return ({SENSOR: "Sensor", MANUAL: "Manually entered", SIMULATED: "DEMO simulated", NASA_OSDR: "NASA OSDR"})[String(source || "").toUpperCase()] || source || "Unspecified source";
    }

    renderMedicalContext(metrics, isDemo) {
        const container = document.getElementById("relevantMedicalInfoBox");
        if (!container) return;
        if (!metrics.length) {
            container.innerHTML = '<div class="emergency-empty">No measurements recorded for the current profile.</div>';
            return;
        }
        container.innerHTML = metrics.map(metric => {
            const measured = metric.measuredAt ? new Date(metric.measuredAt).toLocaleString("en-GB") : "Timestamp unavailable";
            const source = isDemo ? "DEMO simulated" : metric.source;
            return `<article class="emergency-vital-card"><span>${escapeHtml(metric.label)}</span><strong>${escapeHtml(metric.value)} ${escapeHtml(metric.unit)}</strong><small>${escapeHtml(measured)} · ${escapeHtml(source)}</small></article>`;
        }).join("");
    }

    loadIncidents() {
        try {
            const value = JSON.parse(localStorage.getItem(this.storageKey) || "[]");
            this.incidents = Array.isArray(value) ? value : [];
        } catch (_) { this.incidents = []; }
        this.renderIncidents();
    }

    renderIncidents() {
        const container = document.getElementById("incidentHistoryList");
        if (!container) return;
        if (!this.incidents.length) {
            container.innerHTML = '<div class="incident-history-empty">No local summaries saved on this device.</div>';
            return;
        }
        container.innerHTML = this.incidents.map(incident => `<article class="incident-history-item"><div><h3>${escapeHtml(this.typeLabel(incident.type))} · LOCAL, UNSENT</h3><p>${escapeHtml(incident.description)}${incident.context ? `\n${escapeHtml(incident.context)}` : ""}</p><small>Reported ${escapeHtml(this.formatDate(incident.createdAt))}${incident.observedAt ? ` · Observed ${escapeHtml(this.formatDate(incident.observedAt))}` : " · Observation time unspecified"}</small></div><button type="button" class="incident-copy-button" data-copy-incident="${escapeHtml(incident.id)}">Copy summary</button></article>`).join("");
    }

    typeLabel(type) { return ({Respiratory: "Respiratory", Cardiovascular: "Chest or circulation", Trauma: "Impact or injury", Burns: "Burn or wound", Neurological: "Neurological state", Other: "Other situation", Unspecified: "Unspecified"})[type] || type || "Incident"; }

    formatDate(value) {
        if (!value) return "unspecified";
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString("en-GB");
    }

    saveIncident() {
        const form = document.getElementById("incidentForm");
        const feedback = document.getElementById("incidentFormFeedback");
        if (!form?.reportValidity()) return;
        const incident = {
            id: `incident-${Date.now()}`,
            type: document.getElementById("incType").value,
            description: document.getElementById("incDesc").value.trim(),
            context: document.getElementById("incContext").value.trim(),
            observedAt: document.getElementById("incObservedAt").value ? new Date(document.getElementById("incObservedAt").value).toISOString() : null,
            createdAt: new Date().toISOString(),
            persistence: "LOCAL ONLY · unsent"
        };
        this.incidents.unshift(incident);
        try {
            localStorage.setItem(this.storageKey, JSON.stringify(this.incidents));
            form.reset();
            feedback.classList.remove("error");
            feedback.textContent = "Summary saved in browser only. It was not sent to the medical team. You can copy it from the local history.";
            this.renderIncidents();
        } catch (_) {
            this.incidents.shift();
            feedback.classList.add("error");
            feedback.textContent = "The browser did not allow local saving. Copy the information manually and send it through the official channel.";
        }
    }

    incidentText(incident) {
        return [
            "ASTRA Health · local incident summary · UNSENT",
            `Person: ${this.user?.fullName || this.user?.name || "unspecified"}`,
            `Type: ${this.typeLabel(incident.type)}`,
            `Reported: ${this.formatDate(incident.createdAt)}`,
            `Observed: ${this.formatDate(incident.observedAt)}`,
            `Description: ${incident.description}`,
            incident.context ? `Additional context: ${incident.context}` : null,
            "Note: this application did not transmit the report. Use the official mission channel."
        ].filter(Boolean).join("\n");
    }

    async copyIncident(id, button) {
        const incident = this.incidents.find(item => item.id === id);
        if (!incident) return;
        const oldText = button.textContent;
        try {
            await navigator.clipboard.writeText(this.incidentText(incident));
            button.textContent = "Copied";
        } catch (_) {
            button.textContent = "Copy manually from list";
        }
        window.setTimeout(() => { if (button.isConnected) button.textContent = oldText; }, 2500);
    }
}

document.addEventListener("DOMContentLoaded", () => {
    window.emergencyManager = new EmergencyManager();
});