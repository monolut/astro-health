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
        container.innerHTML = '<div class="emergency-empty">Se încarcă ultimele valori disponibile…</div>';

        if (window.apiService?.isApiMode) {
            if (!this.astronautId) {
                this.metricSnapshot = [];
                source.dataset.state = "error";
                source.textContent = "Nu există un profil de astronaut asociat contului. Nu afișăm datele altei persoane.";
                container.innerHTML = '<div class="emergency-empty">Nu sunt date personale disponibile pentru acest cont.</div>';
                return;
            }
            try {
                const metrics = await window.apiService.getMetrics(this.astronautId);
                this.metricSnapshot = this.latestMetrics(metrics || []);
                source.textContent = `Sursă: baza medicală ASTRA · ${this.metricSnapshot.length} indicatori recenți găsiți. Verifică momentul și sursa fiecărei valori.`;
                this.renderMedicalContext(this.metricSnapshot, false);
            } catch (error) {
                this.metricSnapshot = [];
                source.dataset.state = "error";
                source.textContent = `Datele API nu sunt disponibile: ${error.message}`;
                container.innerHTML = '<div class="emergency-empty">Nu am înlocuit datele indisponibile cu valori demonstrative. Consultă dosarul oficial al misiunii.</div>';
            }
            return;
        }

        const demoVitals = DEMO_DATA?.vitals?.[this.astronautId];
        if (!demoVitals) {
            this.metricSnapshot = [];
            source.dataset.state = "demo";
            source.textContent = "Mod DEMO · nu există un profil demonstrativ asociat contului.";
            container.innerHTML = '<div class="emergency-empty">Nu sunt valori disponibile în acest profil demo.</div>';
            return;
        }
        this.metricSnapshot = this.demoMetrics(demoVitals);
        source.dataset.state = "demo";
        source.textContent = "DEMO · valori simulate din setul local de demonstrație; nu sunt măsurători actuale și nu au timestamp individual.";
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
            ["Ritm cardiac", vitals.heartRate], ["Saturație oxigen", vitals.spo2],
            ["Temperatură", vitals.temperature], ["Tensiune arterială", vitals.bloodPressure],
            ["Densitate osoasă", vitals.boneDensity], ["Frecvență respiratorie", vitals.respiratoryRate]
        ];
        return fields.filter(([, item]) => item).map(([label, item]) => ({label, value:item.value, unit:item.unit || "", source:"DEMO", measuredAt:null, demo:true}));
    }

    metricLabel(type) {
        return ({HEART_RATE:"Ritm cardiac",SPO2:"Saturație oxigen",OXYGEN_SATURATION:"Saturație oxigen",BODY_TEMPERATURE:"Temperatură",TEMPERATURE:"Temperatură",BLOOD_PRESSURE_SYSTOLIC:"Tensiune · sistolică",BLOOD_PRESSURE_DIASTOLIC:"Tensiune · diastolică",RESPIRATORY_RATE:"Frecvență respiratorie",BONE_DENSITY:"Densitate osoasă",GLUCOSE:"Glicemie",SLEEP_DURATION:"Durată somn"})[type] || String(type || "Indicator").replaceAll("_", " ");
    }

    sourceLabel(source) {
        return ({SENSOR:"Senzor",MANUAL:"Introdus manual",SIMULATED:"DEMO simulat",NASA_OSDR:"NASA OSDR"})[String(source || "").toUpperCase()] || source || "Sursă nespecificată";
    }

    renderMedicalContext(metrics, isDemo) {
        const container = document.getElementById("relevantMedicalInfoBox");
        if (!container) return;
        if (!metrics.length) {
            container.innerHTML = '<div class="emergency-empty">Nu există măsurători înregistrate pentru profilul curent.</div>';
            return;
        }
        container.innerHTML = metrics.map(metric => {
            const measured = metric.measuredAt ? new Date(metric.measuredAt).toLocaleString("ro-RO") : "Moment indisponibil";
            const source = isDemo ? "DEMO simulat" : metric.source;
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
            container.innerHTML = '<div class="incident-history-empty">Nu există rezumate locale salvate pe acest dispozitiv.</div>';
            return;
        }
        container.innerHTML = this.incidents.map(incident => `<article class="incident-history-item"><div><h3>${escapeHtml(this.typeLabel(incident.type))} · LOCAL, NETRANSMIS</h3><p>${escapeHtml(incident.description)}${incident.context ? `\n${escapeHtml(incident.context)}` : ""}</p><small>Raportat ${escapeHtml(this.formatDate(incident.createdAt))}${incident.observedAt ? ` · Observat ${escapeHtml(this.formatDate(incident.observedAt))}` : " · Momentul observării nespecificat"}</small></div><button type="button" class="incident-copy-button" data-copy-incident="${escapeHtml(incident.id)}">Copiază rezumatul</button></article>`).join("");
    }

    typeLabel(type) { return ({Respiratory:"Respirație",Cardiovascular:"Piept sau circulație",Trauma:"Lovitură sau accidentare",Burns:"Arsură sau rană",Neurological:"Stare neurologică",Other:"Altă situație",Unspecified:"Nespecificat"})[type] || type || "Incident"; }

    formatDate(value) {
        if (!value) return "nespecificat";
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString("ro-RO");
    }

    saveIncident() {
        const form = document.getElementById("incidentForm");
        const feedback = document.getElementById("incidentFormFeedback");
        if (!form?.reportValidity()) return;
        const incident = {
            id:`incident-${Date.now()}`,
            type:document.getElementById("incType").value,
            description:document.getElementById("incDesc").value.trim(),
            context:document.getElementById("incContext").value.trim(),
            observedAt:document.getElementById("incObservedAt").value ? new Date(document.getElementById("incObservedAt").value).toISOString() : null,
            createdAt:new Date().toISOString(),
            persistence:"LOCAL ONLY · netransmis"
        };
        this.incidents.unshift(incident);
        try {
            localStorage.setItem(this.storageKey, JSON.stringify(this.incidents));
            form.reset();
            feedback.classList.remove("error");
            feedback.textContent = "Rezumat salvat doar în browser. Nu a fost trimis echipei medicale. Îl poți copia din istoricul local.";
            this.renderIncidents();
        } catch (_) {
            this.incidents.shift();
            feedback.classList.add("error");
            feedback.textContent = "Browserul nu a permis salvarea locală. Copiază informația manual și transmite-o prin canalul oficial.";
        }
    }

    incidentText(incident) {
        return [
            "ASTRA Health · rezumat local de incident · NETRANSMIS",
            `Persoană: ${this.user?.fullName || this.user?.name || "nespecificată"}`,
            `Tip: ${this.typeLabel(incident.type)}`,
            `Raportat: ${this.formatDate(incident.createdAt)}`,
            `Observat: ${this.formatDate(incident.observedAt)}`,
            `Descriere: ${incident.description}`,
            incident.context ? `Context suplimentar: ${incident.context}` : null,
            "Notă: această aplicație nu a transmis raportul. Folosește canalul oficial al misiunii."
        ].filter(Boolean).join("\n");
    }

    async copyIncident(id, button) {
        const incident = this.incidents.find(item => item.id === id);
        if (!incident) return;
        const oldText = button.textContent;
        try {
            await navigator.clipboard.writeText(this.incidentText(incident));
            button.textContent = "Copiat";
        } catch (_) {
            button.textContent = "Copiază manual din listă";
        }
        window.setTimeout(() => { if (button.isConnected) button.textContent = oldText; }, 2500);
    }
}

document.addEventListener("DOMContentLoaded", () => {
    window.emergencyManager = new EmergencyManager();
});
