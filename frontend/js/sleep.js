class SleepRecoveryPage {
    constructor() {
        this.chart = null;
        this.user = window.authService?.getCurrentUser();
        this.selectedAstronautId = this.user?.astronautId || null;
        document.getElementById("sleepAstronautPicker")?.addEventListener("change", event => {
            this.selectedAstronautId = event.target.value;
            this.load();
        });
        window.addEventListener("astra:modechange", () => this.load());
        this.load();
    }

    async load() {
        const status = document.getElementById("sleepStatus");
        const picker = document.getElementById("sleepAstronautPicker");
        const label = document.getElementById("sleepAstronautPickerLabel");
        const api = window.apiService?.isApiMode;
        status.textContent = "Se încarcă datele sleep & recovery…";
        if (!api) {
            this.render([]);
            status.textContent = "Modul DEMO local nu are un istoric sleep conectat. Activează API Mode pentru datele PostgreSQL; nu sunt afișate valori statice.";
            document.getElementById("sleepSource").textContent = "DEMO MODE · fără măsurători";
            return;
        }
        try {
            if (this.user?.role === "DOCTOR") {
                picker.hidden = false; label.hidden = false;
                if (!picker.options.length) {
                    const crew = await window.apiService.getCrewAstronauts();
                    picker.innerHTML = crew.map(person => `<option value="${escapeHtml(person.id)}">${escapeHtml(person.fullName)} · ${escapeHtml(person.id)}</option>`).join("");
                    if (!this.selectedAstronautId) this.selectedAstronautId = crew[0]?.id || null;
                    picker.value = String(this.selectedAstronautId || "");
                }
            } else {
                picker.hidden = true; label.hidden = true;
                this.selectedAstronautId = this.user?.astronautId || null;
            }
            if (!this.selectedAstronautId) throw new Error("Nu există un astronaut selectat sau asociat acestei sesiuni.");
            const summary = await window.apiService.getHealthSummary(this.selectedAstronautId);
            const all = [...(summary.history || []), ...(summary.latest || [])];
            this.render(all);
            const simulated = all.some(item => item.source === "SIMULATED");
            document.getElementById("sleepSource").textContent = simulated ? "BACKEND · INCLUDE DEMO / SIMULATED" : "BACKEND · date înregistrate";
            status.textContent = `${(summary.history || []).length} măsurători istorice din backend · interval început ${new Date(summary.historyFrom).toLocaleDateString("ro-RO")}.`;
        } catch (error) {
            this.render([]);
            document.getElementById("sleepSource").textContent = "BACKEND · ERROR";
            status.textContent = `Datele sleep & recovery nu s-au putut încărca: ${error.message}`;
        }
    }

    render(metrics) {
        const types = [
            ["SLEEP_DURATION", "Durată somn"], ["SLEEP_QUALITY", "Calitate somn"],
            ["SLEEP_INTERRUPTION_COUNT", "Întreruperi"], ["SLEEP_SCHEDULE_DEVIATION", "Abatere program"],
            ["RECOVERY_SCORE", "Recuperare"], ["FATIGUE_LEVEL", "Oboseală"],
            ["STRESS_LEVEL", "Stres"], ["MOOD_LEVEL", "Dispoziție"], ["WELLBEING_LEVEL", "Stare de bine"]
        ];
        const latest = new Map();
        [...metrics].sort((a,b) => Date.parse(b.measuredAt) - Date.parse(a.measuredAt)).forEach(item => {
            if (!latest.has(item.metricType)) latest.set(item.metricType, item);
        });
        document.getElementById("sleepMetrics").innerHTML = types.map(([type,label]) => {
            const item = latest.get(type);
            const source = item?.source === "SIMULATED" ? "DEMO / SIMULATED" : item?.source || "Source unavailable";
            return `<article class="metric-card"><div class="metric-title">${label}</div><div class="metric-value">${item ? `${escapeHtml(item.value)} <small>${escapeHtml(item.unit)}</small>` : "Not available"}</div><div class="metric-status">${item ? `${new Date(item.measuredAt).toLocaleString("ro-RO")} · ${escapeHtml(source)}` : "Nicio măsurătoare returnată de backend"}</div></article>`;
        }).join("");
        this.chart?.destroy(); this.chart = null;
        const durationRows = metrics.filter(item => item.metricType === "SLEEP_DURATION").sort((a,b) => Date.parse(a.measuredAt) - Date.parse(b.measuredAt));
        const note = document.getElementById("sleepChartMessage");
        if (!durationRows.length || typeof Chart === "undefined") {
            note.textContent = durationRows.length ? "Chart.js nu este disponibil." : "Nu există istoric de durată a somnului în backend.";
            return;
        }
        note.textContent = `${durationRows.length} înregistrări · ${durationRows[0].unit} · sursă: ${[...new Set(durationRows.map(row => row.source))].join(", ")}.`;
        this.chart = new Chart(document.getElementById("sleepHistoryChart"), {type:"line", data:{labels:durationRows.map(row=>new Date(row.measuredAt).toLocaleDateString("ro-RO")),datasets:[{label:"Sleep duration · h",data:durationRows.map(row=>Number(row.value)),borderColor:"#a78bfa",backgroundColor:"rgba(167,139,250,.12)",fill:true,tension:.25}]}, options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{labels:{color:"#e2e8f0"}}},scales:{x:{ticks:{color:"#8892b0",maxTicksLimit:12},grid:{color:"#233554"}},y:{ticks:{color:"#8892b0"},grid:{color:"#233554"}}}}});
    }
}
document.addEventListener("DOMContentLoaded", () => { window.sleepRecoveryPage = new SleepRecoveryPage(); });
