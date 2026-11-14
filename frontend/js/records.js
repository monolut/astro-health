class MedicalRecordsManager {
    constructor() {
        this.currentAstronautId = "ast-01";
        this.storageKeySymptoms = "astra_medical_symptoms";
        this.chartInstance1 = null;
        this.chartInstance2 = null;
        this.backendMeasurements = [];
        this.backendRole = "";
        this.crew = [];
        this.metricsPeriodDays = 30;
        this.init();
    }

    async init() {
        const user = window.authService?.getCurrentUser();
        let astronauts = DEMO_DATA.astronauts;
        if (window.apiService?.isApiMode) {
            try {
                this.backendRole = user?.role || "";
                if (user?.role === "DOCTOR") {
                    this.crew = await window.apiService.getCrewAstronauts();
                    astronauts = this.crew;
                    this.currentAstronautId = String(astronauts[0]?.id || "");
                    const controls = document.getElementById("recordsCrewControls");
                    if (controls) controls.hidden = false;
                } else {
                    astronauts = user?.astronautId ? [{id:user.astronautId, fullName:user.fullName || user.email}] : [];
                    this.currentAstronautId = user?.astronautId ? String(user.astronautId) : "";
                }
                this.backendMeasurements = this.currentAstronautId ? await window.apiService.getMetrics(this.currentAstronautId, this.getMetricsDateFilter()) : [];
            } catch (error) {
                this.backendError = error.message;
                this.currentAstronautId = user?.astronautId || "";
                this.backendMeasurements = [];
            }
            const notice = document.getElementById("recordsDataNotice");
            if (notice) notice.textContent = "Măsurătorile provin din API-ul backend. Simptomele și notele rămân locale; nu există endpoint backend pentru salvarea lor.";
            const symptomNotice = document.getElementById("symptomPersistenceNotice");
            if (symptomNotice) symptomNotice.textContent = "Raportul de simptom se salvează doar în acest browser și nu este transmis echipei medicale.";
            if (user?.role === "DOCTOR") {
                const symptomForm = document.getElementById("symptomForm");
                if (symptomForm) symptomForm.hidden = true;
                if (symptomNotice) symptomNotice.textContent = "Înregistrarea simptomelor de către medic nu este disponibilă: API-ul nu expune un endpoint pentru aceasta.";
            }
        }
        const select = document.getElementById("astronautSelect");
        if (select) {
            select.innerHTML = "";
            astronauts.forEach(ast => {
                const opt = document.createElement("option");
                opt.value = ast.id;
                opt.textContent = `${ast.fullName || ast.name} (${ast.role || "Astronaut"})`;
                if (ast.id === this.currentAstronautId) opt.selected = true;
                select.appendChild(opt);
            });

            if (window.apiService?.isApiMode && this.backendRole === "ASTRONAUT") select.style.display = "none";
            select.addEventListener("change", (e) => {
                this.currentAstronautId = e.target.value;
                this.refreshBackendMeasurements().then(() => this.renderAll());
            });
        }

        const symptomForm = document.getElementById("symptomForm");
        if (symptomForm) {
            symptomForm.addEventListener("submit", (e) => {
                e.preventDefault();
                this.handleSymptomSubmit();
            });
        }

        const filterSelect = document.getElementById("measurementFilter");
        if (filterSelect) {
            filterSelect.addEventListener("change", () => {
                this.renderMeasurementsTable();
            });
        }
        document.getElementById("trendsPeriod")?.addEventListener("change", async event => {
            this.metricsPeriodDays = event.target.value === "all" ? null : Number(event.target.value);
            await this.refreshBackendMeasurements(this.getMetricsDateFilter());
            this.renderAll();
        });

        // Export buttons
        document.getElementById("exportCsvBtn")?.addEventListener("click", () => this.exportCSV());
        document.getElementById("exportJsonBtn")?.addEventListener("click", () => this.exportJSON());
        document.getElementById("exportPdfBtn")?.addEventListener("click", () => alert("Exportul PDF nu este conectat la un generator backend; folosește CSV sau JSON."));

        this.renderAll();
    }

    getMetricsDateFilter() {
        if (!this.metricsPeriodDays) return {};
        const today = new Date();
        const to = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,"0")}-${String(today.getDate()).padStart(2,"0")}`;
        const fromDate = new Date(today);
        fromDate.setDate(fromDate.getDate() - this.metricsPeriodDays + 1);
        const from = `${fromDate.getFullYear()}-${String(fromDate.getMonth()+1).padStart(2,"0")}-${String(fromDate.getDate()).padStart(2,"0")}`;
        return {from, to};
    }

    async refreshBackendMeasurements(filters = this.getMetricsDateFilter()) {
        if (!window.apiService?.isApiMode || !this.currentAstronautId) return;
        try {
            this.backendMeasurements = await window.apiService.getMetrics(this.currentAstronautId, filters);
            this.backendError = "";
        } catch (error) {
            this.backendMeasurements = [];
            this.backendError = error.message;
        }
    }

    getAllMeasurements() {
        if (window.apiService?.isApiMode) {
            const names = {
                HEART_RATE: ["Heart Rate", "bpm"],
                SPO2: ["SpO₂", "%"],
                BLOOD_PRESSURE_SYSTOLIC: ["Blood Pressure (systolic)", "mmHg"],
                BLOOD_PRESSURE_DIASTOLIC: ["Blood Pressure (diastolic)", "mmHg"],
                SLEEP_DURATION: ["Sleep duration", "h"],
                SLEEP_QUALITY: ["Sleep quality", "score"],
                MOOD_LEVEL: ["Mood", "score"],
                STRESS_LEVEL: ["Stress", "score"],
                FATIGUE_LEVEL: ["Fatigue", "score"],
                WELLBEING_LEVEL: ["Wellbeing", "score"]
            };
            return (this.backendMeasurements || []).map(m => ({
                type: names[m.metricType]?.[0] || m.metricType,
                metricId: m.id,
                value: m.value,
                unit: m.unit || names[m.metricType]?.[1] || "",
                timestamp: m.measuredAt || m.createdAt,
                source: `${m.source === "SIMULATED" ? "DEMO / SIMULATED" : (m.source || "BACKEND")} · PostgreSQL`
            }));
        }
        // Colectează din ghiduri medicale, mediu și demo
        let unified = [];
        try {
            const guidedHistory = JSON.parse(localStorage.getItem(`astra_guided_procedures_history_${this.currentAstronautId}`)) || [];
            guidedHistory.forEach(item => {
                unified.push({
                    type: item.title.includes("Pressure") ? "Blood Pressure" : (item.title.includes("Heart") ? "Heart Rate" : "Temperature"),
                    value: item.result,
                    unit: item.title.includes("Pressure") ? "mmHg" : (item.title.includes("Heart") ? "BPM" : "°C"),
                    timestamp: item.timestamp,
                    source: item.source || "Guided Procedures"
                });
            });
            const appendStored = (key, mapEntry) => {
                try {
                    const entries = JSON.parse(localStorage.getItem(key) || "[]");
                    if (Array.isArray(entries)) entries.forEach((entry) => unified.push(mapEntry(entry)));
                } catch (error) {
                    console.warn("[ASTRA Records] Skipping invalid local module data", key);
                }
            };
            appendStored(`astra_env_manual_logs_${this.currentAstronautId}`, (entry) => ({
                type: "Habitat O₂",
                value: entry.o2,
                unit: "%",
                timestamp: entry.timestamp,
                source: "MANUAL DATA · Environment"
            }));
            appendStored(`astra_env_manual_logs_${this.currentAstronautId}`, (entry) => ({
                type: "Habitat CO₂",
                value: entry.co2,
                unit: "%",
                timestamp: entry.timestamp,
                source: "MANUAL DATA · Environment"
            }));
            appendStored(`astra_env_manual_logs_${this.currentAstronautId}`, (entry) => ({
                type: "Habitat Temperature",
                value: entry.temp,
                unit: "°C",
                timestamp: entry.timestamp,
                source: "MANUAL DATA · Environment"
            }));
            appendStored(`astra_env_manual_logs_${this.currentAstronautId}`, (entry) => ({
                type: "Radiation dose rate",
                value: entry.radiation,
                unit: "µSv/h",
                timestamp: entry.timestamp,
                source: "MANUAL DATA · Environment"
            }));
            appendStored(`astra_sleep_logs_${this.currentAstronautId}`, (entry) => ({
                type: "Sleep duration",
                value: entry.hours,
                unit: "h",
                timestamp: entry.date || "Dată indisponibilă",
                source: "MANUAL LOG · Sleep"
            }));
            appendStored(`astra_exercise_logs_${this.currentAstronautId}`, (entry) => ({
                type: `Exercise · ${entry.type}`,
                value: entry.duration,
                unit: "min",
                timestamp: entry.createdAt || entry.date || "Dată indisponibilă",
                source: entry.demo ? "DEMO DATA · Exercise" : "MANUAL LOG · Exercise"
            }));
        } catch (e) {
        }

        // Adăugăm date demonstrative standard dacă lipsesc
        if (unified.length === 0 && !window.apiService?.isApiMode) {
            unified = [
                {
                    type: "Blood Pressure",
                    value: "120/80",
                    unit: "mmHg",
                    timestamp: "2026-11-07 08:00:00 UTC",
                    source: "DEMO DATA (AstroSkin)"
                },
                {
                    type: "Heart Rate",
                    value: "72",
                    unit: "BPM",
                    timestamp: "2026-11-07 08:05:00 UTC",
                    source: "DEMO DATA (Biometric)"
                },
                {
                    type: "Temperature",
                    value: "36.7",
                    unit: "°C",
                    timestamp: "2026-11-07 08:10:00 UTC",
                    source: "DEMO DATA (Ambient)"
                },
                {
                    type: "SpO2",
                    value: "98",
                    unit: "%",
                    timestamp: "2026-11-07 08:15:00 UTC",
                    source: "DEMO DATA (Pulsoximetru)"
                }
            ];
        }
        return unified;
    }

    getSymptoms() {
        try {
            const data = localStorage.getItem(`${this.storageKeySymptoms}_${this.currentAstronautId}`);
            if (!data) return [];
            return JSON.parse(data);
        } catch (e) {
            return [];
        }
    }

    handleSymptomSubmit() {
        const entry = {
            id: "sym-" + Date.now(),
            type: document.getElementById("symptomType").value,
            intensity: document.getElementById("symptomIntensity").value,
            duration: document.getElementById("symptomDuration").value,
            desc: document.getElementById("symptomDesc").value,
            timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19) + " UTC",
            source: "MANUAL REPORT"
        };

        const symptoms = this.getSymptoms();
        symptoms.unshift(entry);
        localStorage.setItem(`${this.storageKeySymptoms}_${this.currentAstronautId}`, JSON.stringify(symptoms));

        document.getElementById("symptomForm").reset();
        this.renderAll();
        alert(window.apiService?.isApiMode
            ? "Raportul a fost păstrat doar local în acest browser. Nu a fost trimis backend-ului și nu este vizibil echipei medicale."
            : "Simptomul a fost salvat local în modul demo; nu a fost trimis la un server.");
    }

    renderAll() {
        this.renderOverview();
        this.renderMeasurementsTable();
        this.renderCharts();
        this.renderTimeline();
    }

    renderOverview() {
        const measurements = this.getAllMeasurements();
        const symptoms = this.getSymptoms();
        const grid = document.getElementById("medicalOverviewGrid");
        if (!grid) return;
        const validTimes = measurements.filter((item) => !String(item.source).includes("DEMO DATA")).map((item) => new Date(item.timestamp)).filter((date) => !Number.isNaN(date.getTime()));
        const latestTime = validTimes.length ? new Date(Math.max(...validTimes.map((date) => date.getTime()))).toLocaleString("ro-RO") : "Indisponibil";

        grid.innerHTML = `
            <div class="metric-card">
                <div class="metric-title">Total Măsurători</div>
                <div class="metric-val">${measurements.length}</div>
            </div>
            <div class="metric-card">
                <div class="metric-title">Simptome Raportate</div>
                <div class="metric-val" style="color: var(--accent-yellow);">${symptoms.length}</div>
            </div>
            <div class="metric-card">
                <div class="metric-title">Evenimente Medicale</div>
                <div class="metric-val" style="color: var(--accent-cyan);">${measurements.length + symptoms.length}</div>
            </div>
            <div class="metric-card">
                <div class="metric-title">Ultima Actualizare Dosar</div>
                <div class="metric-val" style="font-size: 0.9rem; margin-top: 5px;">${escapeHtml(latestTime)}</div>
            </div>
        `;
    }

    renderMeasurementsTable() {
        const tbody = document.getElementById("measurementsTableBody");
        const filter = document.getElementById("measurementFilter")?.value || "ALL";
        if (!tbody) return;

        const measurements = this.getAllMeasurements();
        const filtered = filter === "ALL" ? measurements : measurements.filter(m => m.type.toLowerCase().includes(filter.toLowerCase()));

        tbody.innerHTML = "";
        if (filtered.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted);">${escapeHtml(this.backendError || (window.apiService?.isApiMode ? "Nicio măsurătoare disponibilă în backend." : "Nicio înregistrare găsită pentru filtrul selectat."))}</td></tr>`;
            return;
        }

        filtered.forEach(m => {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td><strong>${escapeHtml(m.type)}</strong></td>
                <td style="font-family: var(--font-tech); color: var(--accent-cyan);">${escapeHtml(m.value)}</td>
                <td>${escapeHtml(m.unit)}</td>
                <td>${escapeHtml(m.timestamp)}</td>
                <td><span style="font-size: 0.75rem; color: var(--accent-yellow);">${escapeHtml(m.source)}</span></td>
                <td>${window.apiService?.isApiMode && this.backendRole === "ASTRONAUT" && m.metricId != null ? `<button type="button" class="btn-action ai-insight-button" data-metric-id="${escapeHtml(m.metricId)}">Cere explicație</button>` : "—"}</td>
            `;
            tr.querySelector(".ai-insight-button")?.addEventListener("click", event => this.requestAIInsight(event.currentTarget.dataset.metricId, event.currentTarget));
            tbody.appendChild(tr);
        });
    }

    async requestAIInsight(metricId, button) {
        const panel = document.getElementById("aiInsightResult");
        if (!panel) return;
        panel.hidden = false;
        panel.textContent = "Se solicită AI Insight backend-ului…";
        if (button) button.disabled = true;
        try {
            const result = await window.apiService.generateAIInsight(metricId);
            const content = result?.content || {};
            const fields = [
                ["Ce măsoară", content.what_it_measures],
                ["Observație", content.observation],
                ["Interpretare generală", content.interpretation],
                ["Context necesar", Array.isArray(content.context_needed) ? content.context_needed.join(" · ") : content.context_needed],
                ["Limitări", content.limitations]
            ];
            panel.innerHTML = `<div class="panel-title">AI Insight pentru măsurătoarea ${escapeHtml(metricId)}</div><p style="color:var(--accent-yellow)">Explicație informativă, nu diagnostic sau recomandare de tratament.</p>${fields.map(([title,value])=>`<p><strong>${escapeHtml(title)}:</strong> ${escapeHtml(value || "Nu a fost furnizat.")}</p>`).join("")}`;
        } catch (error) {
            panel.textContent = `AI Insight nu este disponibil: ${error.message}`;
        } finally {
            if (button) button.disabled = false;
        }
    }

    renderCharts() {
        if (typeof Chart === "undefined") {
            ["trendsChart1", "trendsChart2"].forEach((id) => {
                const canvas = document.getElementById(id);
                if (canvas) canvas.parentElement.textContent = "Grafic indisponibil offline.";
            });
            return;
        }
        if (window.apiService?.isApiMode) {
            const rows = this.backendMeasurements || [];
            const series = (type) => rows.filter(m => m.metricType === type).slice(0, 12).reverse();
            const render = (id, type, label, color, slot) => {
                const canvas = document.getElementById(id);
                if (!canvas) return;
                const entries = series(type);
                if (!entries.length) {
                    const note = document.createElement("p");
                    note.className = "no-data-message";
                    note.textContent = `Nu există valori ${label} disponibile în backend.`;
                    canvas.replaceWith(note);
                    return;
                }
                this[slot]?.destroy();
                this[slot] = new Chart(canvas.getContext("2d"), {type:"line",data:{labels:entries.map(m=>new Date(m.measuredAt).toLocaleDateString("ro-RO")),datasets:[{label:`${label} · ${entries[0].unit}`,data:entries.map(m=>Number(m.value)),borderColor:color,tension:.25}]},options:{responsive:true,maintainAspectRatio:false,scales:{x:{ticks:{color:"#8892b0"}},y:{ticks:{color:"#8892b0"}}}}});
            };
            render("trendsChart1", "HEART_RATE", "Ritm cardiac", "#00f0ff", "chartInstance1");
            render("trendsChart2", "SPO2", "SpO₂", "#10b981", "chartInstance2");
            return;
        }
        // Demonstration charts are separated by unit as well.
        const ctx1 = document.getElementById("trendsChart1")?.getContext("2d");
        if (ctx1) {
            if (this.chartInstance1) this.chartInstance1.destroy();
            this.chartInstance1 = new Chart(ctx1, {
                type: "line",
                data: {
                    labels: ["Ziua -4", "Ziua -3", "Ziua -2", "Ziua -1", "Azi"],
                    datasets: [
                        {
                            label: "Puls (BPM) · DEMO",
                            data: [70, 72, 71, 74, 72],
                            borderColor: "#00f0ff",
                            backgroundColor: "rgba(0,240,255,0.1)",
                            tension: 0.3
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        x: {ticks: {color: "#8892b0"}, grid: {color: "#233554"}},
                        y: {ticks: {color: "#8892b0"}, grid: {color: "#233554"}}
                    }
                }
            });
        }

        // Chart 2: SpO₂ (%)
        const ctx2 = document.getElementById("trendsChart2")?.getContext("2d");
        if (ctx2) {
            if (this.chartInstance2) this.chartInstance2.destroy();
            this.chartInstance2 = new Chart(ctx2, {
                type: "line",
                data: {
                    labels: ["Ziua -4", "Ziua -3", "Ziua -2", "Ziua -1", "Azi"],
                    datasets: [
                        {
                            label: "SpO₂ (%) · DEMO",
                            data: [98, 97, 98, 99, 98],
                            borderColor: "#10b981",
                            backgroundColor: "rgba(16,185,129,0.1)",
                            tension: 0.3
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        x: {ticks: {color: "#8892b0"}, grid: {color: "#233554"}},
                        y: {ticks: {color: "#8892b0"}, grid: {color: "#233554"}}
                    }
                }
            });
        }
    }

    renderTimeline() {
        const container = document.getElementById("timelineContainer");
        if (!container) return;

        if (window.apiService?.isApiMode) {
            this.renderBackendTimeline(container);
            return;
        }

        const symptoms = this.getSymptoms();
        container.innerHTML = "";

        // Evenimente statice demonstrative pentru Medical Timeline
        const timelineEvents = window.apiService?.isApiMode ? [] : [
            {
                time: "08:00 UTC",
                type: "Blood Pressure Measurement",
                desc: "Exemplu de înregistrare demonstrativă, nu provine dintr-o măsurătoare.",
                source: "DEMO DATA"
            },
            {
                time: "09:30 UTC",
                type: "Exercise Session",
                desc: "Exemplu de antrenament demonstrativ, nu provine dintr-o sesiune sincronizată.",
                source: "DEMO DATA"
            }
        ];

        symptoms.forEach(s => {
            timelineEvents.unshift({
                time: s.timestamp,
                type: `Simptom: ${s.type} (Intensitate: ${s.intensity}/10)`,
                desc: s.desc,
                source: "Manual Report"
            });
        });

        if (!timelineEvents.length && window.apiService?.isApiMode) {
            container.textContent = "Cronologia evenimentelor non-metrice nu este disponibilă prin API.";
            return;
        }

        timelineEvents.forEach(ev => {
            const div = document.createElement("div");
            div.className = "timeline-item";
            div.innerHTML = `
                <div style="display: flex; justify-content: space-between;">
                    <strong style="color: var(--accent-cyan);">${escapeHtml(ev.time)} – ${escapeHtml(ev.type)}</strong>
                    <span style="font-size: 0.75rem; color: var(--text-muted);">${escapeHtml(ev.source)}</span>
                </div>
                <p style="color: var(--text-main); margin-top: 2px;">${escapeHtml(ev.desc)}</p>
            `;
            container.appendChild(div);
        });
    }

    async renderBackendTimeline(container) {
        container.textContent = "Se încarcă evenimentele backend…";
        try {
            const events = [];
            if (this.backendRole === "ASTRONAUT") {
                const [checkinPage, quickUpdates] = await Promise.all([
                    window.apiService.getCheckIns(),
                    window.apiService.getQuickUpdates()
                ]);
                (checkinPage?.content || []).forEach(checkin => events.push({
                    time: checkin.submittedAt || checkin.date,
                    type: `Check-in ${checkin.type}`,
                    source: "BACKEND · CHECK-IN",
                    details: (checkin.metrics || []).map(metric => `${metric.metricType}: ${metric.value} ${metric.unit}`).join(" · ")
                }));
                quickUpdates.forEach(metric => events.push({
                    time: metric.measuredAt,
                    type: "Quick Update",
                    source: `BACKEND · ${metric.source}`,
                    details: `${metric.metricType}: ${metric.value} ${metric.unit}`
                }));
            } else {
                (this.backendMeasurements || []).forEach(metric => events.push({
                    time: metric.measuredAt,
                    type: metric.metricType,
                    source: `BACKEND · ${metric.source}`,
                    details: `${metric.value} ${metric.unit}`
                }));
            }
            events.sort((a,b) => new Date(b.time) - new Date(a.time));
            container.innerHTML = "";
            if (!events.length) {
                container.textContent = "Nu există evenimente returnate de endpoint-urile backend disponibile.";
                return;
            }
            events.forEach(event => {
                const card = document.createElement("div");
                card.className = "timeline-item";
                card.innerHTML = `<strong style="color:var(--accent-cyan)">${escapeHtml(event.type)} · ${escapeHtml(new Date(event.time).toLocaleString("ro-RO"))}</strong><div style="font-size:.75rem;color:var(--text-muted)">${escapeHtml(event.source)}</div><p>${escapeHtml(event.details || "Fără valori atașate.")}</p>`;
                container.appendChild(card);
            });
            const note = document.createElement("p");
            note.style.color = "var(--text-muted)";
            note.textContent = this.backendRole === "ASTRONAUT"
                ? "Cronologia combină check-in-urile și Quick Updates disponibile. Backend-ul nu expune o rută timeline consolidată sau lista alertelor astronautului."
                : "Backend-ul nu expune o rută timeline pentru medic; sunt afișate doar măsurătorile accesibile prin roster și metric endpoint.";
            container.appendChild(note);
        } catch (error) {
            container.textContent = `Cronologia backend nu a putut fi încărcată: ${error.message}`;
        }
    }

    exportCSV() {
        const measurements = this.getAllMeasurements();
        let csv = "Tip,Valoare,Unitate,Data,Sursa\n";
        const cell = (value) => {
            let text = String(value ?? "");
            if (/^[=+@\-\t\r]/.test(text)) text = `'${text}`;
            return `"${text.replace(/"/g, '""')}"`;
        };
        measurements.forEach(m => {
            csv += [m.type, m.value, m.unit, m.timestamp, m.source].map(cell).join(",") + "\n";
        });
        const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ASTRA_Medical_Report_${this.currentAstronautId}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    }

    exportJSON() {
        const data = {
            astronautId: this.currentAstronautId,
            exportDate: new Date().toISOString(),
            measurements: this.getAllMeasurements(),
            symptoms: this.getSymptoms()
        };
        const blob = new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'});
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ASTRA_Medical_Report_${this.currentAstronautId}.json`;
        a.click();
    }
}

document.addEventListener("DOMContentLoaded", () => {
    window.medicalRecordsManager = new MedicalRecordsManager();
});
