class ChartsManager {
    constructor() {
        this.heartRateChart = null;
        this.spo2Chart = null;
        this.historyMetricChart = null;
        this.metrics = [];
        this.watchPollTimer = null;
        this.watchListenersBound = false;
        this.init();
    }

    async init() {
        this.bindQuickUpdateForm();
        this.bindMetricType();
        document.getElementById("historyMetricType")?.addEventListener("change", event => this.renderHistoryChart(event.target.value));
        if (window.apiService?.isApiMode) {
            await this.loadBackendData();
            this.startAppleWatchPolling();
        }
        else {
            this.setTelemetryMode("demo", "Demo mode", "Local samples · no live sensors");
            this.updateMetricSummary([], true);
            this.renderDemoCharts();
        }
        this.initTimeButtons();
    }

    setTelemetryMode(state, title, detail) {
        const badge = document.getElementById("telemetryDataMode");
        if (!badge) return;
        badge.dataset.state = state;
        const strong = badge.querySelector("strong");
        const small = badge.querySelector("small");
        if (strong) strong.textContent = title;
        if (small) small.textContent = detail;
    }

    updateMetricSummary(records, allowDemo = false) {
        const demoProfile = DEMO_DATA?.vitals?.["ast-01"] || {};
        const configs = [
            {type: "HEART_RATE", prefix: "telemetryHeartRate", demo: demoProfile.heartRate},
            {type: "SPO2", prefix: "telemetrySpo2", demo: demoProfile.spo2},
            {type: "BODY_TEMPERATURE", prefix: "telemetryTemperature", demo: demoProfile.temperature}
        ];
        const timestamp = record => Date.parse(record?.measuredAt || record?.timestamp || "") || 0;
        const latestOf = type => records.filter(record => record.metricType === type).sort((a, b) => timestamp(b) - timestamp(a))[0];
        const show = (prefix, record, fallback) => {
            const value = document.getElementById(`${prefix}Value`);
            const unit = document.getElementById(`${prefix}Unit`);
            const meta = document.getElementById(`${prefix}Meta`);
            const demo = !record && allowDemo && fallback;
            const raw = record ? record.value : demo ? fallback.value : null;
            if (value) value.textContent = raw == null ? "—" : (Number.isFinite(Number(raw)) ? new Intl.NumberFormat("en-GB", {maximumFractionDigits: 2}).format(Number(raw)) : String(raw));
            if (unit) unit.textContent = record?.unit || fallback?.unit || "";
            if (meta) {
                const date = record?.measuredAt || record?.timestamp;
                meta.textContent = record
                    ? `${record.source || "API"} · ${date ? new Date(date).toLocaleString("en-GB", {day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit"}) : "timestamp unavailable"}`
                    : demo ? "DEMO · local sample, no timestamp" : "No measurements available";
            }
        };
        configs.forEach(config => show(config.prefix, latestOf(config.type), config.demo));
        const systolic = latestOf("BLOOD_PRESSURE_SYSTOLIC");
        const diastolic = latestOf("BLOOD_PRESSURE_DIASTOLIC");
        const bpValue = document.getElementById("telemetryBloodPressureValue");
        const bpUnit = document.getElementById("telemetryBloodPressureUnit");
        const bpMeta = document.getElementById("telemetryBloodPressureMeta");
        if (bpValue) bpValue.textContent = systolic && diastolic ? `${systolic.value}/${diastolic.value}` : (allowDemo ? demoProfile.bloodPressure?.value || "—" : "—");
        if (bpUnit) bpUnit.textContent = systolic?.unit || diastolic?.unit || (allowDemo ? demoProfile.bloodPressure?.unit : null) || "mmHg";
        if (bpMeta) {
            const latest = [systolic, diastolic].filter(Boolean).sort((a, b) => timestamp(b) - timestamp(a))[0];
            bpMeta.textContent = latest
                ? `${latest.source || "API"} · ${latest.measuredAt ? new Date(latest.measuredAt).toLocaleString("en-GB", {day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit"}) : "timestamp unavailable"}`
                : allowDemo ? "DEMO · local sample, no timestamp" : records.length ? "Both components are missing in available data" : "No measurements available";
        }
    }

    async loadBackendData() {
        const user = window.authService?.getCurrentUser();
        const form = document.getElementById("quickUpdateForm");
        if (user?.role !== "ASTRONAUT" || !user?.astronautId) {
            this.setTelemetryMode("unavailable", "Profile without personal access", "Sign in with an astronaut account");
            this.updateMetricSummary([]);
            if (form) form.hidden = true;
            this.showChartMessage("vitalsChart", "Personal telemetry data is available for the authenticated astronaut account.");
            this.showChartMessage("vitalsChartSpo2", "Open Medical Operations for authorized crew data.");
            this.setQuickStatus("Quick Updates can only be created from an astronaut account.");
            return;
        }
        try {
            const summary = await window.apiService.getHealthSummary(user.astronautId);
            this.metrics = [...(summary.history || []), ...(summary.latest || [])];
            this.setTelemetryMode("api", "Connected to backend", `${this.metrics.length} records · awaiting Apple Watch`);
            this.updateMetricSummary(this.metrics);
            this.renderMetricCharts(this.metrics);
            this.populateHistoryMetricSelect();
            this.renderHistoryChart(document.getElementById("historyMetricType")?.value);
            await this.loadQuickUpdateHistory();
        } catch (error) {
            this.setTelemetryMode("unavailable", "Data unavailable", "The backend did not return any measurements");
            this.updateMetricSummary([]);
            this.setQuickStatus(error.message);
            this.showChartMessage("vitalsChart", `Could not load measurements: ${error.message}`);
            this.showChartMessage("vitalsChartSpo2", `Could not load measurements: ${error.message}`);
            this.showChartMessage("healthHistoryChart", `Could not load history: ${error.message}`);
        }
        document.querySelectorAll(".btn-time").forEach(button => {
            button.disabled = true;
            button.title = "Demo time ranges are disabled in API mode.";
        });
    }

    startAppleWatchPolling() {
        if (this.watchPollTimer) clearInterval(this.watchPollTimer);
        const poll = () => {
            if (document.visibilityState === "visible") this.pollAppleWatch();
        };
        poll();
        this.watchPollTimer = setInterval(poll, 5000);
        if (!this.watchListenersBound) {
            this.watchListenersBound = true;
            document.addEventListener("visibilitychange", poll);
            window.addEventListener("astra:modechange", event => {
                if (event.detail?.apiMode) {
                    this.loadBackendData().then(() => this.startAppleWatchPolling());
                } else {
                    clearInterval(this.watchPollTimer);
                    this.watchPollTimer = null;
                    this.setWatchBridgeState("waiting", "API Mode is disabled. Live data is not being polled.", "Stream stopped");
                }
            });
        }
    }

    async pollAppleWatch() {
        if (!window.apiService?.isApiMode || window.authService?.getCurrentUser()?.role !== "ASTRONAUT") return;
        try {
            const latest = await window.apiService.getLatestAppleWatchHeartRate();
            if (!latest) {
                this.setWatchBridgeState("waiting", "Awaiting first measurement. Start streaming from the ASTRA app on Apple Watch.", "No live data");
                return;
            }
            const measuredAt = Date.parse(latest.measuredAt || "") || 0;
            const ageMs = Math.max(0, Date.now() - measuredAt);
            const isLive = ageMs <= 30000;
            const time = latest.measuredAt ? new Date(latest.measuredAt).toLocaleTimeString("en-GB", {hour: "2-digit", minute: "2-digit", second: "2-digit"}) : "unknown time";
            this.setTelemetryMode(isLive ? "watch-live" : "api", isLive ? "Apple Watch · live" : "Connected to backend", isLive ? `Last heart rate received at ${time}` : `Last Apple Watch heart rate: ${time}`);
            this.setWatchBridgeState(isLive ? "live" : "stale", isLive ? `Active stream · last updated at ${time}.` : `Last measurement was at ${time}; start streaming on the watch for new values.`, `${latest.value} bpm · ${time}`);
            if (!this.metrics.some(metric => metric.id === latest.id)) {
                this.metrics.push(latest);
                const heartRate = this.metrics.filter(metric => metric.metricType === "HEART_RATE").sort((a, b) => new Date(a.measuredAt) - new Date(b.measuredAt));
                this.updateMetricSummary(this.metrics);
                this.renderOneMetricChart("vitalsChart", heartRate.slice(-120), "Heart rate", "#00f0ff");
                if (document.getElementById("historyMetricType")?.value === "HEART_RATE") this.renderHistoryChart("HEART_RATE");
            }
        } catch (_) {
            this.setWatchBridgeState("stale", "Could not verify Apple Watch stream. Check backend connection and authentication.", "Connection unavailable");
        }
    }

    setWatchBridgeState(state, message, sample) {
        const indicator = document.getElementById("watchBridgeIndicator");
        const status = document.getElementById("watchBridgeStatus");
        const reading = document.getElementById("watchBridgeSample");
        if (indicator) indicator.dataset.state = state;
        if (status) status.textContent = message;
        if (reading) reading.textContent = sample;
    }

    populateHistoryMetricSelect() {
        const select = document.getElementById("historyMetricType");
        if (!select) return;
        const types = [...new Set(this.metrics.map(metric => metric.metricType))].sort();
        select.innerHTML = types.length ? types.map(type => `<option value="${escapeHtml(type)}">${escapeHtml(type.replaceAll("_", " "))}</option>`).join("") : '<option value="">No metrics</option>';
        if (types.includes("SLEEP_DURATION")) select.value = "SLEEP_DURATION";
    }

    renderHistoryChart(type) {
        this.historyMetricChart?.destroy(); this.historyMetricChart = null;
        const canvas = document.getElementById("healthHistoryChart");
        if (!canvas) return;
        const rows = this.metrics.filter(metric => metric.metricType === type).sort((a, b) => new Date(a.measuredAt) - new Date(b.measuredAt)).slice(-500);
        if (!rows.length) { this.showChartMessage("healthHistoryChart", "No historical data points for the selected metric in the backend."); return; }
        if (canvas.nextElementSibling?.classList.contains("no-data-message")) canvas.nextElementSibling.remove();
        canvas.hidden = false;
        if (typeof Chart === "undefined") { this.showChartMessage("healthHistoryChart", "Chart.js is unavailable; values remain accessible in Medical Records."); return; }
        const simulated = rows.some(row => row.source === "SIMULATED");
        this.historyMetricChart = new Chart(canvas.getContext("2d"), {type: "line", data: {labels: rows.map(row => new Date(row.measuredAt).toLocaleString("en-GB")), datasets: [{label: `${type.replaceAll("_", " ")} · ${rows[0].unit}${simulated ? " · DEMO / SIMULATED" : ""}`, data: rows.map(row => Number(row.value)), borderColor: "#f59e0b", backgroundColor: "rgba(245,158,11,.12)", fill: true, tension: .2}]}, options: {responsive: true, maintainAspectRatio: false, plugins: {legend: {labels: {color: "#e2e8f0"}}}, scales: {x: {ticks: {color: "#8892b0", maxTicksLimit: 12}, grid: {color: "#233554"}}, y: {ticks: {color: "#8892b0"}, grid: {color: "#233554"}}}}});
    }

    renderMetricCharts(metrics) {
        this.renderOneMetricChart("vitalsChart", metrics.filter(metric => metric.metricType === "HEART_RATE"), "Heart rate", "#00f0ff");
        this.renderOneMetricChart("vitalsChartSpo2", metrics.filter(metric => metric.metricType === "SPO2"), "SpO₂", "#10b981");
    }

    renderOneMetricChart(canvasId, rows, label, color) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;
        if (canvasId === "vitalsChart") { this.heartRateChart?.destroy(); this.heartRateChart = null; }
        else if (canvasId === "vitalsChartSpo2") { this.spo2Chart?.destroy(); this.spo2Chart = null; }
        if (canvas.nextElementSibling?.classList.contains("no-data-message")) canvas.nextElementSibling.remove();
        canvas.hidden = false;
        if (typeof Chart === "undefined") {
            this.showChartMessage(canvasId, "Chart is unavailable. Values remain accessible in Medical Records.");
            return;
        }
        const sorted = [...rows].sort((a, b) => new Date(a.measuredAt) - new Date(b.measuredAt));
        if (!sorted.length) {
            this.showChartMessage(canvasId, `No ${label} measurements found in the backend.`);
            return;
        }
        const chart = new Chart(canvas.getContext("2d"), {
            type: "line",
            data: {
                labels: sorted.map(item => new Date(item.measuredAt).toLocaleString("en-GB", {month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"})),
                datasets: [{label: `${label} · ${sorted[0].unit}`, data: sorted.map(item => Number(item.value)), borderColor: color, backgroundColor: `${color}22`, tension: .25, fill: true}]
            },
            options: {responsive: true, maintainAspectRatio: false, scales: {x: {ticks: {color: "#8892b0"}, grid: {color: "#233554"}}, y: {ticks: {color: "#8892b0"}, grid: {color: "#233554"}}}, plugins: {legend: {labels: {color: "#e2e8f0"}}}}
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
        this.showChartMessage("healthHistoryChart", "Local DEMO mode does not have integrated sleep or historical telemetry data.");
        if (typeof Chart === "undefined") {
            this.setTelemetryMode("unavailable", "Charts unavailable", "Chart.js could not be loaded");
            this.showChartMessage("vitalsChart", "Chart unavailable; use the measurements history.");
            this.showChartMessage("vitalsChartSpo2", "Chart unavailable; use the measurements history.");
            return;
        }
        const demo = DEMO_DATA.history;
        const startIndex = range === "1h" ? Math.max(0, demo.labels.length - 2) : range === "6h" ? Math.max(0, demo.labels.length - 6) : 0;
        const labels = demo.labels.slice(startIndex);
        const heart = demo.heartRate.slice(startIndex);
        const oxygen = demo.spo2.slice(startIndex);
        this.heartRateChart?.destroy();
        this.spo2Chart?.destroy();
        this.renderDemoOne("vitalsChart", labels, heart, "Heart rate · DEMO", "#00f0ff");
        this.renderDemoOne("vitalsChartSpo2", labels, oxygen, "SpO₂ · DEMO", "#10b981");
    }

    renderDemoOne(id, labels, values, label, color) {
        const canvas = document.getElementById(id);
        if (!canvas) return;
        const chart = new Chart(canvas.getContext("2d"), {type: "line", data: {labels, datasets: [{label, data: values, borderColor: color, backgroundColor: `${color}22`, tension: .35, fill: true}]}, options: {responsive: true, maintainAspectRatio: false, plugins: {legend: {labels: {color: "#e2e8f0"}}}, scales: {x: {ticks: {color: "#8892b0"}, grid: {color: "#233554"}}, y: {ticks: {color: "#8892b0"}, grid: {color: "#233554"}}}}});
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
        const units = {HEART_RATE: "bpm", RESTING_HEART_RATE: "bpm", SPO2: "%", BLOOD_PRESSURE_SYSTOLIC: "mmHg", BLOOD_PRESSURE_DIASTOLIC: "mmHg", BODY_TEMPERATURE: "°C", BLOOD_GLUCOSE: "mg/dL", BODY_WEIGHT: "kg", BMI: "kg/m²", BONE_DENSITY: "g/cm²", MUSCLE_MASS: "kg", SLEEP_DURATION: "h", SLEEP_QUALITY: "score_1_5", SLEEP_INTERRUPTION_COUNT: "count", SLEEP_SCHEDULE_DEVIATION: "min", RECOVERY_SCORE: "%", MOOD_LEVEL: "score_1_5", STRESS_LEVEL: "score_1_5", FATIGUE_LEVEL: "score_1_5", WELLBEING_LEVEL: "score_1_5", ANXIETY_LEVEL: "score_1_5", EXERCISE_DURATION: "min", EXERCISE_INTENSITY: "score_1_5", PHYSICAL_ACTIVITY_LEVEL: "score_1_5", POST_EXERCISE_RECOVERY: "%", WATER_INTAKE: "mL", CALORIE_INTAKE: "kcal", NUTRITION_SCORE: "%", HYDRATION_STATUS: "%", RADIATION_EXPOSURE: "mSv", OXYGEN_CONCENTRATION: "%", CO2_CONCENTRATION: "ppm", ENVIRONMENT_TEMPERATURE: "°C", HUMIDITY: "%", CABIN_PRESSURE: "kPa", SUIT_PRESSURE: "kPa"};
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
            if (!Number.isFinite(metric.value) || !metric.unit || !metric.measuredAt || measuredAt > Date.now()) {
                this.setQuickStatus("Please verify the value, unit, and measurement timestamp.");
                return;
            }
            if (submit) submit.disabled = true;
            this.setQuickStatus("Saving to backend…");
            try {
                if (window.apiService?.isApiMode) {
                    const saved = await window.apiService.createQuickUpdate(metric);
                    if (saved?.id == null) throw new Error("The backend did not confirm creating the Quick Update.");
                    this.setQuickStatus("Quick Update saved to backend. This does not modify any Check-in.");
                    this.metrics = await window.apiService.getMetrics(window.authService.getCurrentUser().astronautId);
                    this.updateMetricSummary(this.metrics);
                    this.renderMetricCharts(this.metrics);
                    await this.loadQuickUpdateHistory();
                } else {
                    const key = "astra_demo_quick_updates";
                    const rows = JSON.parse(localStorage.getItem(key) || "[]");
                    rows.unshift({...metric, id: `demo-${Date.now()}`, source: "DEMO LOCAL"});
                    localStorage.setItem(key, JSON.stringify(rows));
                    this.setQuickStatus("Quick Update saved locally in demo mode; not sent to backend.");
                    this.renderQuickRows(rows);
                }
                form.reset();
                document.getElementById("quickMetricType")?.dispatchEvent(new Event("change"));
                const time = document.getElementById("quickMetricTime");
                if (time) time.value = this.toLocalDateTime(new Date());
            } catch (error) {
                this.setQuickStatus(`Save failed: ${error.message}`);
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
            container.textContent = `Could not load Quick Updates history: ${error.message}`;
        }
    }

    renderQuickRows(rows) {
        const container = document.getElementById("quickUpdatesHistory");
        if (!container) return;
        if (!rows?.length) { container.innerHTML = "<p>No manual measurements recorded yet.</p>"; return; }
        const names = {HEART_RATE: "Heart rate", RESTING_HEART_RATE: "Resting heart rate", SPO2: "Oxygen saturation", BODY_TEMPERATURE: "Body temperature", BLOOD_PRESSURE_SYSTOLIC: "Systolic blood pressure", BLOOD_PRESSURE_DIASTOLIC: "Diastolic blood pressure", SLEEP_DURATION: "Sleep duration", STRESS_LEVEL: "Stress", FATIGUE_LEVEL: "Fatigue", MOOD_LEVEL: "Mood", WATER_INTAKE: "Water intake", RADIATION_EXPOSURE: "Radiation exposure"};
        const sorted = [...rows].sort((a, b) => (Date.parse(b.measuredAt || "") || 0) - (Date.parse(a.measuredAt || "") || 0));
        container.innerHTML = `<div><table class="history-table"><thead><tr><th>Indicator</th><th>Value</th><th>Time</th><th>Source</th></tr></thead><tbody>${sorted.slice(0, 30).map(item => `<tr><td>${escapeHtml(names[item.metricType] || item.metricType.replaceAll("_", " "))}</td><td>${escapeHtml(item.value)} ${escapeHtml(item.unit)}</td><td>${escapeHtml(item.measuredAt ? new Date(item.measuredAt).toLocaleString("en-GB") : "—")}</td><td>${escapeHtml(item.source || "DEMO LOCAL")}</td></tr>`).join("")}</tbody></table></div>`;
    }

    setQuickStatus(message) {
        const status = document.getElementById("quickUpdateStatus");
        if (status) status.textContent = message;
    }
}

document.addEventListener("DOMContentLoaded", () => {
    window.chartsManager = new ChartsManager();
});