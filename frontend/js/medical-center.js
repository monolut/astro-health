class MedicalOperationsCenter {
    constructor() {
        this.data = new MedicalPortalData();
        this.crew = [];
        this.alerts = [];
        this.activities = [];
        this.source = "REAL";
        this.bind();
        this.load();
    }

    bind() {
        document.getElementById("rosterSearch").addEventListener("input", () => this.renderRoster());
        document.getElementById("rosterFilterStatus").addEventListener("change", () => this.renderRoster());
        window.addEventListener("astra:modechange", () => this.load());
    }

    async load() {
        const status = document.getElementById("medicalStatusMessage");
        status.className = "medical-notice"; status.textContent = "Loading authorized crew, alerts, and recent activity…";
        document.getElementById("medicalSourceBadge").textContent = "LOADING";
        try {
            const result = await this.data.loadCrewData();
            this.crew = result.crew; this.alerts = result.alerts; this.source = result.source;
            this.activities = await this.data.loadRecentCrewActivity(this.crew, 30);
            document.getElementById("medicalSourceBadge").textContent = this.source;
            const hasFailures = this.crew.some(person => person.metricLoadError);
            status.className = `medical-notice${hasFailures ? " warning" : ""}`;
            status.textContent = this.source.includes("DEMO")
                ? "DEMO / SIMULATED · Synthetic profiles, 90-day measurements, check-ins, exercise records and review examples are shown to demonstrate the workflow. They are not real astronaut records."
                : hasFailures ? "Crew roster is loaded; some metric records could not be loaded. Missing values are shown as Not available." : "Live crew records loaded from authorized backend endpoints. RED/YELLOW/GREEN are operational summaries, not diagnoses.";
            this.renderAll();
            await this.loadMedicalAI();
        } catch (error) {
            this.crew = []; this.alerts = []; this.activities = [];
            document.getElementById("medicalSourceBadge").textContent = this.data.isApi ? "REAL · ERROR" : "DEMO";
            status.className = "medical-notice warning";
            status.textContent = `Crew monitoring could not load: ${error.message}`;
            this.renderAll();
        }
    }

    renderAll() { this.renderStats(); this.renderRoster(); this.renderAlerts(); this.renderActivity(); }

    renderStats() {
        const counts = {RED: 0, YELLOW: 0, GREEN: 0, GRAY: 0};
        this.crew.forEach(person => { counts[this.data.status(person, this.alerts).code] += 1; });
        document.getElementById("statTotalCrew").textContent = this.crew.length || (this.data.isApi ? "0" : "—");
        document.getElementById("statRed").textContent = this.crew.length ? counts.RED : "—";
        document.getElementById("statYellow").textContent = this.crew.length ? counts.YELLOW : "—";
        document.getElementById("statGreen").textContent = this.crew.length ? counts.GREEN : "—";
        document.getElementById("statGray").textContent = this.crew.length ? counts.GRAY : "—";
        const alerts = this.data.activeAlerts(this.alerts).length;
        document.getElementById("statAlerts").textContent = this.data.isApi ? alerts : `${alerts} · DEMO`;
    }

    visibleCrew() {
        const query = document.getElementById("rosterSearch").value.trim().toLowerCase();
        const filter = document.getElementById("rosterFilterStatus").value;
        return [...this.crew].filter(person => {
            const status = this.data.status(person, this.alerts).code;
            const name = `${person.fullName || person.name || ""} ${person.astronautId || person.id || ""}`.toLowerCase();
            return (!query || name.includes(query)) && (filter === "ALL" || status === filter);
        }).sort((a, b) => {
            const priority = {RED: 0, YELLOW: 1, GREEN: 2, GRAY: 3};
            const score = priority[this.data.status(a, this.alerts).code] - priority[this.data.status(b, this.alerts).code];
            if (score) return score;
            const aTime = Date.parse(a.lastActivityAt || this.data.latestMetrics(a.metrics).values().next().value?.measuredAt || "") || 0;
            const bTime = Date.parse(b.lastActivityAt || this.data.latestMetrics(b.metrics).values().next().value?.measuredAt || "") || 0;
            return bTime - aTime;
        });
    }

    renderRoster() {
        const tbody = document.getElementById("rosterTableBody");
        const crew = this.visibleCrew();
        if (!crew.length) { tbody.innerHTML = `<tr><td colspan="9" class="medical-muted">${this.crew.length ? "No crew members match these filters." : "No authorized crew data returned."}</td></tr>`; return; }
        tbody.innerHTML = crew.map(person => {
            const id = person.astronautId || person.id, name = person.fullName || person.name || `Astronaut ${id}`;
            const latest = this.data.latestMetrics(person.metrics);
            const pulse = latest.get("HEART_RATE"), sys = latest.get("BLOOD_PRESSURE_SYSTOLIC"), dia = latest.get("BLOOD_PRESSURE_DIASTOLIC"), stress = latest.get("STRESS_LEVEL"), temperature = latest.get("BODY_TEMPERATURE");
            const pressure = sys && dia ? `${sys.value}/${dia.value} ${this.data.escape(sys.unit || dia.unit || "")}` : null;
            const status = this.data.status(person, this.alerts), lastUpdate = this.data.lastDataAt(person);
            return `<tr><td><span class="medical-status ${status.code}" title="${this.data.escape(status.reason)}">${status.code} · ${this.data.escape(status.label)}</span></td><td><strong>${this.data.escape(name)}</strong><div class="medical-muted">ID ${this.data.escape(id)} · ${this.data.escape(person.missionName || "Mission not available")}</div></td><td>${pulse ? this.data.value(pulse.value, pulse.unit) : "Not available"}</td><td>${pressure || "Not available"}</td><td>${temperature ? this.data.value(temperature.value, temperature.unit) : "Not available"}</td><td>${stress ? this.data.value(stress.value, stress.unit) : "Not available"}</td><td>${this.data.date(person.latestCheckInAt)}</td><td><span title="${this.data.escape(status.reason)}">${this.data.date(lastUpdate)}</span>${lastUpdate && Date.now() - Date.parse(lastUpdate) > 86400000 ? '<div class="medical-muted">Stale · &gt;24h</div>' : ""}</td><td><div class="medical-actions"><a class="medical-button" href="medical-profiles.html?id=${encodeURIComponent(id)}">Profile</a><button type="button" data-message-astronaut="${this.data.escape(id)}">Message</button></div></td></tr>`;
        }).join("");
        tbody.querySelectorAll("[data-message-astronaut]").forEach(button => button.addEventListener("click", () => this.openConversation(button.dataset.messageAstronaut)));
    }

    async openConversation(astronautId) {
        if (!window.crewMessages) { document.getElementById("messagesStatus").textContent = "Chatul comun nu s-a inițializat încă; deschide Crew Communications."; return; }
        await window.crewMessages.openConversation(astronautId);
        document.getElementById("conversationTitle").scrollIntoView({behavior: "smooth", block: "center"});
    }


    async loadMedicalAI() {
        const container = document.getElementById("medicalAIOverview");
        if (!container) return;
        if (!this.data.isApi) {
            container.innerHTML = this.crew.map(person => {
                const recent = [...this.data.latestMetrics(person.metrics).values()];
                const sleep = this.data.metricValue(person.metrics, "SLEEP_DURATION");
                const recovery = this.data.metricValue(person.metrics, "RECOVERY_SCORE");
                const notes = [sleep ? `Latest sleep record: ${this.data.value(sleep.value, sleep.unit)} · ${this.data.date(sleep.measuredAt)}` : "No sleep record", recovery ? `Recovery record: ${this.data.value(recovery.value, recovery.unit)} · ${this.data.date(recovery.measuredAt)}` : "No recovery record"];
                return `<article class="medical-event"><strong>${this.data.escape(person.fullName)} · DEMO / SIMULATED</strong><p>${recent.length} synthetic measurement types are available for review. ${this.data.escape(notes.join(" · "))}</p><p>Descriptive data context only. This panel does not generate a diagnosis or treatment recommendation.</p></article>`;
            }).join("") || '<div class="medical-state">No local demo profiles are available.</div>';
            return;
        }
        if (window.authService?.getCurrentUser()?.role !== "DOCTOR") return;
        container.textContent = "Loading patient-specific history…";
        try {
            const astronauts = await window.apiService.getDoctorAIOverview();
            if (!astronauts.length) { container.textContent = "No assigned astronaut records."; return; }
            container.replaceChildren();
            astronauts.forEach(person => {
                const article = document.createElement("article"); article.className = "medical-event";
                const title = document.createElement("strong"); title.textContent = person.astronautName; article.appendChild(title);
                const trends = person.trends || [];
                const p = document.createElement("p"); p.textContent = trends.length ? trends.map(t => `${t.symptomKey}: ${t.classification} · ${t.reportsIn7Days} report(s)/7d`).join(" | ") : "No structured symptom trend reports in the last 7 days."; article.appendChild(p);
                const metricComparisons = person.measurementComparisons || [];
                const comparisonLine = document.createElement("p");
                comparisonLine.textContent = metricComparisons.length ? "Personal measurement comparisons (manual/sensor only): " + metricComparisons.map(m => m.classification === "DESCRIPTIVE_COMPARISON_AVAILABLE" ? `${m.metricType}: ${m.recentAverage} ${m.unit} (n=${m.recentSampleCount}) vs own prior 30-day average ${m.personalBaselineAverage} (n=${m.baselineSampleCount})` : `${m.metricType}: insufficient personal baseline (${m.baselineSampleCount} prior sample(s))`).join(" · ") : "No recent comparable personal measurements.";
                article.appendChild(comparisonLine);
                const summary = (person.summaries || [])[0];
                const detail = document.createElement("p"); detail.textContent = summary ? `${summary.date} · ${summary.summary}` : "No daily summary stored yet."; article.appendChild(detail);
                const actions = document.createElement("div"); actions.className = "medical-actions";
                const add = document.createElement("button"); add.type="button"; add.textContent="Add doctor instruction"; add.addEventListener("click", async () => { const text=window.prompt(`Instruction for ${person.astronautName}`); if(!text?.trim()) return; try { await window.apiService.createDoctorAIInstruction(person.astronautId,{instruction:text.trim()}); await this.loadMedicalAI(); } catch(e) { window.alert(`Could not save instruction: ${e.message}`); } }); actions.appendChild(add);
                (person.instructions || []).filter(i => i.status === "PENDING_CONFIRMATION").forEach(instruction => { const confirm=document.createElement("button"); confirm.type="button"; confirm.textContent=`Confirm: ${instruction.instruction}`; confirm.addEventListener("click",async()=>{try{await window.apiService.confirmDoctorAIInstruction(instruction.id);await this.loadMedicalAI();}catch(e){window.alert(`Could not confirm: ${e.message}`);}}); actions.appendChild(confirm); });
                (person.instructions || []).forEach(instruction => { const row=document.createElement("p"); row.textContent=`Care plan (${instruction.status}): ${instruction.instruction}${instruction.frequency ? ` · ${instruction.frequency}` : ""}`; article.appendChild(row); });
                article.appendChild(actions); container.appendChild(article);
            });
        } catch (error) { container.textContent = `Medical intelligence unavailable: ${error.message}`; }
    }

    renderAlerts() {
        const container = document.getElementById("medicalAlertsFeed");
        const priority = {CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3};
        const alerts = this.data.activeAlerts(this.alerts).sort((a, b) => (priority[a.severity] ?? 4) - (priority[b.severity] ?? 4) || Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 8);
        if (!alerts.length) { container.innerHTML = `<div class="medical-state">No active alert examples for this data source.</div>`; return; }
        container.innerHTML = alerts.map(alert => `<article class="medical-event ${["CRITICAL", "HIGH"].includes(alert.severity) ? "priority" : ""}"><div style="display:flex;justify-content:space-between;gap:8px"><strong>${alert.source === "SIMULATED" ? "DEMO · " : ""}${this.data.escape(alert.severity)} · ${this.data.escape(alert.title)}</strong><span class="medical-activity-badge">${this.data.escape(alert.status)}</span></div><p>${this.data.escape(alert.astronautName || `Astronaut ${alert.astronautId}`)} · ${this.data.escape(alert.metricType || "Indicator")} ${this.data.value(alert.metricValue, alert.metricUnit)} · ${this.data.date(alert.createdAt)} · ${this.data.escape(alert.source === "SIMULATED" ? "DEMO / SIMULATED" : alert.source || "source unavailable")}</p><p>${this.data.escape(alert.description)}</p><div class="medical-actions">${alert.source !== "SIMULATED" && alert.status === "ACTIVE" ? `<button type="button" data-alert-action="ack" data-alert-id="${this.data.escape(alert.id)}">Acknowledge</button>` : ""}${alert.source !== "SIMULATED" ? `<button type="button" data-alert-action="resolve" data-alert-id="${this.data.escape(alert.id)}">Resolve</button>` : ""}</div></article>`).join("");
        container.querySelectorAll("[data-alert-action]").forEach(button => button.addEventListener("click", () => this.updateAlert(button.dataset.alertId, button.dataset.alertAction)));
    }

    async updateAlert(id, action) {
        const status = document.getElementById("medicalStatusMessage");
        status.textContent = "Updating alert in backend…";
        try {
            const saved = action === "ack" ? await window.apiService.acknowledgeDoctorAlert(id) : await window.apiService.resolveDoctorAlert(id);
            this.alerts = this.alerts.map(alert => String(alert.id) === String(saved.id) ? saved : alert);
            this.renderAll(); status.textContent = "Alert status updated by backend.";
        } catch (error) { status.textContent = `Alert update failed: ${error.message}`; }
    }

    renderActivity() {
        const container = document.getElementById("recentMedicalActivity");
        const activity = [...this.activities].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)).slice(0, 8);
        if (!activity.length) { container.innerHTML = `<div class="medical-state">No timeline activity returned for the last 30 days.</div>`; return; }
        container.innerHTML = activity.map(item => {
            const metrics = (item.metrics || []).map(metric => `${metric.metricType}: ${metric.value} ${metric.unit}`).join(" · ");
            const alertText = item.alert ? `${item.alert.title || item.alert.type}: ${item.alert.description || ""}` : "";
            return `<article class="medical-event"><strong>${this.data.escape(item.astronautName || `Astronaut ${item.astronautId}`)}${!this.data.isApi ? " · DEMO" : ""}</strong><p>${this.data.escape(item.eventType || "Recorded medical event")} · ${this.data.date(item.timestamp)}</p><p>${this.data.escape(metrics || alertText || item.observations || "Recorded timeline event")}</p></article>`;
        }).join("");
    }
}
document.addEventListener("DOMContentLoaded", () => { window.medicalCenter = new MedicalOperationsCenter(); });
