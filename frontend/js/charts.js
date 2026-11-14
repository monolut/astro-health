class ChartsManager {
    constructor() {
        this.heartRateChart = null;
        this.spo2Chart = null;
        this.metrics = [];
        this.init();
    }

    async init() {
        this.bindQuickUpdateForm();
        this.bindMetricType();
        if (window.apiService?.isApiMode) await this.loadBackendData();
        else this.renderDemoCharts();
        this.initTimeButtons();
    }

    async loadBackendData() {
        const user = window.authService?.getCurrentUser();
        const form = document.getElementById("quickUpdateForm");
        if (user?.role !== "ASTRONAUT" || !user?.astronautId) {
            if (form) form.hidden = true;
            this.showChartMessage("vitalsChart", "Datele personale sunt disponibile pentru contul de astronaut autentificat.");
            this.showChartMessage("vitalsChartSpo2", "Deschide Medical Operations pentru datele echipajului autorizat.");
            this.setQuickStatus("Quick Updates pot fi create numai dintr-un cont de astronaut.");
            return;
        }
        try {
            this.metrics = await window.apiService.getMetrics(user.astronautId);
            this.renderMetricCharts(this.metrics);
            await this.loadQuickUpdateHistory();
        } catch (error) {
            this.setQuickStatus(error.message);
            this.showChartMessage("vitalsChart", `Nu s-au putut încărca măsurătorile: ${error.message}`);
            this.showChartMessage("vitalsChartSpo2", `Nu s-au putut încărca măsurătorile: ${error.message}`);
        }
        document.querySelectorAll(".btn-time").forEach(button => {
            button.disabled = true;
            button.title = "Intervalele demonstrative sunt dezactivate în modul API.";
        });
    }

    renderMetricCharts(metrics) {
        this.renderOneMetricChart("vitalsChart", metrics.filter(metric => metric.metricType === "HEART_RATE"), "Ritm cardiac", "#00f0ff");
        this.renderOneMetricChart("vitalsChartSpo2", metrics.filter(metric => metric.metricType === "SPO2"), "SpO₂", "#10b981");
    }

    renderOneMetricChart(canvasId, rows, label, color) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        if (canvas.nextElementSibling?.classList.contains("no-data-message")) canvas.nextElementSibling.remove();
        canvas.hidden = false;
        if (typeof Chart === "undefined") {
            this.showChartMessage(canvasId, "Graficul nu este disponibil. Valorile rămân accesibile în Medical Records.");
            return;
        }
        const sorted = [...rows].sort((a, b) => new Date(a.measuredAt) - new Date(b.measuredAt));
        if (!sorted.length) {
            this.showChartMessage(canvasId, `Nu există măsurători ${label} în backend.`);
            return;
        }
        const chart = new Chart(canvas.getContext("2d"), {
            type: "line",
            data: {
                labels: sorted.map(item => new Date(item.measuredAt).toLocaleString("ro-RO", {month:"short", day:"numeric", hour:"2-digit", minute:"2-digit"})),
                datasets: [{label: `${label} · ${sorted[0].unit}`, data: sorted.map(item => Number(item.value)), borderColor: color, backgroundColor: `${color}22`, tension:.25, fill:true}]
            },
            options: {responsive:true, maintainAspectRatio:false, scales:{x:{ticks:{color:"#8892b0"},grid:{color:"#233554"}},y:{ticks:{color:"#8892b0"},grid:{color:"#233554"}}},plugins:{legend:{labels:{color:"#e2e8f0"}}}}
        });
        if (canvasId === "vitalsChart") this.heartRateChart = chart;
        else this.spo2Chart = chart;
    }

    showChartMessage(canvasId, message) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        let note = canvas.nextElementSibling?.classList.contains("no-data-message") ? canvas.nextElementSibling : null;
        if (!note) note = document.createElement("p");
        note.className = "no-data-message";
        note.setAttribute("role", "status");
        note.textContent = message;
        canvas.hidden = true;
        canvas.insertAdjacentElement("afterend", note);
    }

    renderDemoCharts(range = "all") {
        if (typeof Chart === "undefined") {
            this.showChartMessage("vitalsChart", "Grafic indisponibil; folosește istoricul măsurătorilor.");
            this.showChartMessage("vitalsChartSpo2", "Grafic indisponibil; folosește istoricul măsurătorilor.");
            return;
        }
        const demo = DEMO_DATA.history;
        const startIndex = range === "1h" ? Math.max(0, demo.labels.length - 2) : range === "6h" ? Math.max(0, demo.labels.length - 6) : 0;
        const labels = demo.labels.slice(startIndex);
        const heart = demo.heartRate.slice(startIndex);
        const oxygen = demo.spo2.slice(startIndex);
        this.heartRateChart?.destroy();
        this.spo2Chart?.destroy();
        this.renderDemoOne("vitalsChart", labels, heart, "Ritm cardiac · DEMO", "#00f0ff");
        this.renderDemoOne("vitalsChartSpo2", labels, oxygen, "SpO₂ · DEMO", "#10b981");
    }

    renderDemoOne(id, labels, values, label, color) {
        const canvas = document.getElementById(id);
        if (!canvas) return;
        const chart = new Chart(canvas.getContext("2d"), {type:"line",data:{labels,datasets:[{label,data:values,borderColor:color,backgroundColor:`${color}22`,tension:.35,fill:true}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{labels:{color:"#e2e8f0"}}},scales:{x:{ticks:{color:"#8892b0"},grid:{color:"#233554"}},y:{ticks:{color:"#8892b0"},grid:{color:"#233554"}}}}});
        if (id === "vitalsChart") this.heartRateChart = chart;
        else this.spo2Chart = chart;
    }

    initTimeButtons() {
        document.querySelectorAll(".btn-time").forEach(button => button.addEventListener("click", () => {
            if (window.apiService?.isApiMode) return;
            document.querySelectorAll(".btn-time").forEach(item => item.classList.toggle("active", item === button));
            this.renderDemoCharts(button.dataset.range);
        }));
    }

    bindMetricType() {
        const select = document.getElementById("quickMetricType");
        const unit = document.getElementById("quickMetricUnit");
        const units = {HEART_RATE:"bpm",SPO2:"%",BLOOD_PRESSURE_SYSTOLIC:"mmHg",BLOOD_PRESSURE_DIASTOLIC:"mmHg",SLEEP_DURATION:"h",SLEEP_QUALITY:"score",MOOD_LEVEL:"score",STRESS_LEVEL:"score",FATIGUE_LEVEL:"score",WELLBEING_LEVEL:"score"};
        const update = () => { if (unit && select) unit.value = units[select.value] || ""; };
        select?.addEventListener("change", update);
        update();
        const time = document.getElementById("quickMetricTime");
        if (time) time.value = this.toLocalDateTime(new Date());
    }

    toLocalDateTime(date) {
        const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
        return local.toISOString().slice(0, 16);
    }

    bindQuickUpdateForm() {
        const form = document.getElementById("quickUpdateForm");
        form?.addEventListener("submit", async event => {
            event.preventDefault();
            const submit = form.querySelector("button[type='submit']");
            const selectedTime = document.getElementById("quickMetricTime").value;
            const measuredAt = Date.parse(selectedTime);
            const metric = {
                metricType: document.getElementById("quickMetricType").value,
                value: Number(document.getElementById("quickMetricValue").value),
                unit: document.getElementById("quickMetricUnit").value.trim(),
                measuredAt: Number.isFinite(measuredAt) ? new Date(measuredAt).toISOString() : ""
            };
            if (!Number.isFinite(metric.value) || metric.value < 0 || !metric.unit || !metric.measuredAt || measuredAt > Date.now()) {
                this.setQuickStatus("Verifică valoarea, unitatea și data măsurătorii.");
                return;
            }
            if (submit) submit.disabled = true;
            this.setQuickStatus("Se salvează în backend…");
            try {
                if (window.apiService?.isApiMode) {
                    const saved = await window.apiService.createQuickUpdate(metric);
                    if (saved?.id == null) throw new Error("Backendul nu a confirmat crearea Quick Update-ului.");
                    this.setQuickStatus("Quick Update salvat în backend. Acesta nu modifică niciun Check-in.");
                    this.metrics = await window.apiService.getMetrics(window.authService.getCurrentUser().astronautId);
                    this.renderMetricCharts(this.metrics);
                    await this.loadQuickUpdateHistory();
                } else {
                    const key = "astra_demo_quick_updates";
                    const rows = JSON.parse(localStorage.getItem(key) || "[]");
                    rows.unshift({...metric, id:`demo-${Date.now()}`, source:"DEMO LOCAL"});
                    localStorage.setItem(key, JSON.stringify(rows));
                    this.setQuickStatus("Quick Update salvat local în modul demo; nu a fost trimis la backend.");
                    this.renderQuickRows(rows);
                }
                form.reset();
                document.getElementById("quickMetricType")?.dispatchEvent(new Event("change"));
                const time = document.getElementById("quickMetricTime");
                if (time) time.value = this.toLocalDateTime(new Date());
            } catch (error) {
                this.setQuickStatus(`Salvarea a eșuat: ${error.message}`);
            } finally {
                if (submit) submit.disabled = false;
            }
        });
    }

    async loadQuickUpdateHistory() {
        const container = document.getElementById("quickUpdatesHistory");
        if (!container) return;
        try {
            const rows = await window.apiService.getQuickUpdates();
            this.renderQuickRows(rows);
        } catch (error) {
            container.textContent = `Istoricul Quick Updates nu s-a putut încărca: ${error.message}`;
        }
    }

    renderQuickRows(rows) {
        const container = document.getElementById("quickUpdatesHistory");
        if (!container) return;
        if (!rows?.length) { container.textContent = "Nu există Quick Updates încă."; return; }
        container.innerHTML = `<div style="overflow-x:auto"><table class="history-table"><thead><tr><th>Indicator</th><th>Valoare</th><th>Moment</th><th>Sursă</th></tr></thead><tbody>${rows.slice(0,30).map(item => `<tr><td>${escapeHtml(item.metricType)}</td><td>${escapeHtml(item.value)} ${escapeHtml(item.unit)}</td><td>${escapeHtml(new Date(item.measuredAt).toLocaleString("ro-RO"))}</td><td>${escapeHtml(item.source || "DEMO LOCAL")}</td></tr>`).join("")}</tbody></table></div>`;
    }

    setQuickStatus(message) {
        const status = document.getElementById("quickUpdateStatus");
        if (status) status.textContent = message;
    }
}

document.addEventListener("DOMContentLoaded", () => {
    window.chartsManager = new ChartsManager();
});
