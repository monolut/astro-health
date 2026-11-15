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
        status.textContent = "Loading sleep & recovery data…";
        if (!api) {
            this.render([]);
            status.textContent = "Local DEMO mode does not have a connected sleep history. Enable API Mode for PostgreSQL data; no static values are displayed.";
            document.getElementById("sleepSource").textContent = "DEMO MODE · no measurements";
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
            if (!this.selectedAstronautId) throw new Error("No astronaut is selected or associated with this session.");
            const summary = await window.apiService.getHealthSummary(this.selectedAstronautId);
            const all = [...(summary.history || []), ...(summary.latest || [])];
            this.render(all);
            const simulated = all.some(item => item.source === "SIMULATED");
            document.getElementById("sleepSource").textContent = simulated ? "BACKEND · INCLUDES DEMO / SIMULATED" : "BACKEND · recorded data";
            status.textContent = `${(summary.history || []).length} historical measurements from backend · range started ${new Date(summary.historyFrom).toLocaleDateString("en-GB")}.`;
        } catch (error) {
            this.render([]);
            document.getElementById("sleepSource").textContent = "BACKEND · ERROR";
            status.textContent = `Sleep & recovery data could not be loaded: ${error.message}`;
        }
    }

    render(metrics) {
        const types = [
            ["SLEEP_DURATION", "Sleep duration"], ["SLEEP_QUALITY", "Sleep quality"],
            ["SLEEP_INTERRUPTION_COUNT", "Interruptions"], ["SLEEP_SCHEDULE_DEVIATION", "Schedule deviation"],
            ["RECOVERY_SCORE", "Recovery"], ["FATIGUE_LEVEL", "Fatigue"],
            ["STRESS_LEVEL", "Stress"], ["MOOD_LEVEL", "Mood"], ["WELLBEING_LEVEL", "Well-being"]
        ];
        const latest = new Map();
        [...metrics].sort((a,b) => Date.parse(b.measuredAt) - Date.parse(a.measuredAt)).forEach(item => {
            if (!latest.has(item.metricType)) latest.set(item.metricType, item);
        });
        document.getElementById("sleepMetrics").innerHTML = types.map(([type,label]) => {
            const item = latest.get(type);
            const source = item?.source === "SIMULATED" ? "DEMO / SIMULATED" : item?.source || "Source unavailable";
            return `<article class="metric-card"><div class="metric-title">${label}</div><div class="metric-value">${item ? `${escapeHtml(item.value)} <small>${escapeHtml(item.unit)}</small>` : "Not available"}</div><div class="metric-status">${item ? `${new Date(item.measuredAt).toLocaleString("en-GB")} · ${escapeHtml(source)}` : "No measurements returned by backend"}</div></article>`;
        }).join("");
        this.chart?.destroy(); this.chart = null;
        const durationRows = metrics.filter(item => item.metricType === "SLEEP_DURATION").sort((a,b) => Date.parse(a.measuredAt) - Date.parse(b.measuredAt));
        const note = document.getElementById("sleepChartMessage");
        if (!durationRows.length || typeof Chart === "undefined") {
            note.textContent = durationRows.length ? "Chart.js is unavailable." : "No sleep duration history in backend.";
            return;
        }
        note.textContent = `${durationRows.length} records · ${durationRows[0].unit} · source: ${[...new Set(durationRows.map(row => row.source))].join(", ")}.`;
        this.chart = new Chart(document.getElementById("sleepHistoryChart"), {type:"line", data:{labels:durationRows.map(row=>new Date(row.measuredAt).toLocaleDateString("en-GB")),datasets:[{label:"Sleep duration · h",data:durationRows.map(row=>Number(row.value)),borderColor:"#a78bfa",backgroundColor:"rgba(167,139,250,.12)",fill:true,tension:.25}]}, options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{labels:{color:"#e2e8f0"}}},scales:{x:{ticks:{color:"#8892b0",maxTicksLimit:12},grid:{color:"#233554"}},y:{ticks:{color:"#8892b0"},grid:{color:"#233554"}}}}});
    }
}
document.addEventListener("DOMContentLoaded", () => { window.sleepRecoveryPage = new SleepRecoveryPage(); });