(() => {
    const labels = {
        HEART_RATE: "Heart rate", HEART_RATE_VARIABILITY_SDNN: "Heart rate variability · SDNN",
        STEP_COUNT: "Steps", ACTIVE_ENERGY_BURNED: "Active energy", RESPIRATORY_RATE: "Respiratory rate",
        SLEEP_DURATION: "Sleep segment", SPO2: "Blood oxygen", WRIST_TEMPERATURE: "Wrist temperature",
        EXERCISE_DURATION: "Workout duration"
    };
    const units = {
        HEART_RATE: "bpm", HEART_RATE_VARIABILITY_SDNN: "ms", STEP_COUNT: "count",
        ACTIVE_ENERGY_BURNED: "kcal", RESPIRATORY_RATE: "breaths/min", SLEEP_DURATION: "h",
        SPO2: "%", WRIST_TEMPERATURE: "°C", EXERCISE_DURATION: "min"
    };

    class SensorMonitoringPanel {
        constructor() {
            this.latest = [];
            this.chart = null;
            this.history = [];
            this.canvas = document.getElementById("sensorHistoryChart");
            document.getElementById("sensorMetricType")?.addEventListener("change", event => this.loadMetricHistory(event.target.value));
            document.getElementById("sensorRetry")?.addEventListener("click", () => this.load());
            window.addEventListener("astra:modechange", () => this.load());
            this.load();
        }

        async load() {
            const state = document.getElementById("sensorConnectionState");
            const cards = document.getElementById("sensorLatestMeasurements");
            if (!state || !cards) return;
            if (!window.apiService?.isApiMode) {
                state.dataset.state = "empty";
                state.textContent = "Demo mode · live HealthKit data is not available in this browser.";
                cards.innerHTML = '<p class="no-data-message">Connect Apple Health in AstroHealth Companion and use API mode to view real sensor measurements.</p>';
                this.showHistoryMessage("No live sensor history is available in demo mode.");
                return;
            }
            const user = window.authService?.getCurrentUser?.();
            if (user?.role !== "ASTRONAUT") {
                state.dataset.state = "unavailable";
                state.textContent = "Sensor measurements are only available in the authenticated astronaut view.";
                cards.innerHTML = '<p class="no-data-message">Sign in to an astronaut account to view personal Apple Health measurements.</p>';
                this.showHistoryMessage("No astronaut sensor history is available for this account.");
                return;
            }
            state.dataset.state = "loading";
            state.textContent = "Loading synchronized sensor records…";
            cards.innerHTML = '<p class="no-data-message">Loading Apple Health history…</p>';
            try {
                const response = await window.apiService.getSensorMeasurements({page: 0, size: 100});
                this.latest = response.latestMeasurements || [];
                this.renderSummary(response);
                this.populateMetricSelect();
                const selected = document.getElementById("sensorMetricType")?.value;
                if (selected) await this.loadMetricHistory(selected);
                else this.showHistoryMessage("No Apple Health measurements have been synchronized to this astronaut profile.");
            } catch (error) {
                state.dataset.state = "error";
                state.textContent = `Sensor history could not be loaded: ${error.message}`;
                cards.innerHTML = '<p class="no-data-message">The API request failed. Check the backend connection and try again.</p>';
                this.showHistoryMessage(error.message);
            }
        }

        renderSummary(response) {
            const state = document.getElementById("sensorConnectionState");
            const cards = document.getElementById("sensorLatestMeasurements");
            const latestByType = new Map(this.latest.map(record => [record.metricType, record]));
            const types = Object.keys(labels);
            cards.innerHTML = types.map(type => {
                const record = latestByType.get(type);
                const value = record ? `${this.escape(this.formatValue(record.value))} ${this.escape(record.unit || units[type])}` : "—";
                const detail = record
                    ? `${this.escape(new Date(record.measuredAt).toLocaleString("ro-RO"))} · ${this.escape(record.sourceDevice || "Apple Health")}`
                    : "No sample available";
                return `<article class="sensor-metric-card"><span>${this.escape(labels[type])}</span><strong>${value}</strong><small>${detail}</small></article>`;
            }).join("");
            if (this.latest.length) {
                state.dataset.state = "connected";
                state.textContent = "Apple Health records have reached this astronaut profile.";
            } else {
                state.dataset.state = "empty";
                state.textContent = "No sensor measurements received yet. Connect in AstroHealth Companion.";
            }
            const lastSync = document.getElementById("sensorLastSync");
            lastSync.textContent = response.lastSynchronizedAt
                ? `Latest record received by backend ${new Date(response.lastSynchronizedAt).toLocaleString("ro-RO")}.`
                : "No synchronization has reached the backend yet.";
        }

        populateMetricSelect() {
            const select = document.getElementById("sensorMetricType");
            if (!select) return;
            const previous = select.value;
            const found = new Set(this.latest.map(row => row.metricType));
            const types = Object.keys(labels).filter(type => found.has(type));
            select.innerHTML = types.length
                ? types.map(type => `<option value="${this.escape(type)}">${this.escape(labels[type])}</option>`).join("")
                : '<option value="">No sensor history</option>';
            if (types.includes(previous)) select.value = previous;
            else if (types.includes("HEART_RATE")) select.value = "HEART_RATE";
            else if (types.length) select.value = types[0];
        }

        async loadMetricHistory(metricType) {
            if (!metricType || !window.apiService?.isApiMode) return;
            const status = document.getElementById("sensorHistoryState");
            status.textContent = "Loading historical samples…";
            try {
                const result = await window.apiService.getSensorMeasurements({metricType, page: 0, size: 100});
                this.history = result.history?.content || [];
                this.renderHistory(metricType);
            } catch (error) {
                this.showHistoryMessage(`History could not be loaded: ${error.message}`);
            }
        }

        renderHistory(metricType) {
            this.chart?.destroy();
            this.chart = null;
            const rows = [...this.history].sort((a, b) => new Date(a.measuredAt) - new Date(b.measuredAt));
            if (!rows.length) {
                this.showHistoryMessage("No historical measurements for this metric.");
                return;
            }
            const status = document.getElementById("sensorHistoryState");
            status.textContent = `${rows.length} sensor samples shown · ${rows[0].unit} · newest first in the complete server history.`;
            if (this.canvas?.nextElementSibling?.classList.contains("no-data-message")) this.canvas.nextElementSibling.remove();
            if (this.canvas) this.canvas.hidden = false;
            if (typeof Chart !== "undefined" && this.canvas) {
                this.chart = new Chart(this.canvas.getContext("2d"), {
                    type: "line",
                    data: {labels: rows.map(row => new Date(row.measuredAt).toLocaleString("ro-RO")),
                        datasets: [{label: `${labels[metricType] || metricType} · ${rows[0].unit}`,
                            data: rows.map(row => Number(row.value)), borderColor: "#69dce3",
                            backgroundColor: "rgba(105,220,227,.12)", fill: true, tension: .2}]},
                    options: {responsive: true, maintainAspectRatio: false,
                        plugins: {legend: {labels: {color: "#e2e8f0"}}},
                        scales: {x: {ticks: {color: "#8892a8", maxTicksLimit: 10}, grid: {color: "#233554"}},
                            y: {ticks: {color: "#8892a8"}, grid: {color: "#233554"}}}}
                });
            } else {
                this.showHistoryMessage("Chart.js is not available. The timestamped history table remains available below.");
            }
            const table = document.getElementById("sensorHistoryRows");
            table.innerHTML = `<div><table class="history-table"><thead><tr><th>Measured at</th><th>Value</th><th>Device</th><th>Source</th></tr></thead><tbody>${[...rows].reverse().map(row => `<tr><td>${this.escape(new Date(row.measuredAt).toLocaleString("ro-RO"))}</td><td>${this.escape(this.formatValue(row.value))} ${this.escape(row.unit)}</td><td>${this.escape(row.sourceDevice || "Apple Health")}</td><td>${this.escape(row.source)}</td></tr>`).join("")}</tbody></table></div>`;
        }

        showHistoryMessage(message) {
            this.chart?.destroy();
            this.chart = null;
            const status = document.getElementById("sensorHistoryState");
            if (status) status.textContent = message;
            const table = document.getElementById("sensorHistoryRows");
            if (table) table.innerHTML = "";
            if (this.canvas) {
                this.canvas.hidden = true;
                let note = this.canvas.nextElementSibling;
                if (!note?.classList.contains("no-data-message")) {
                    note = document.createElement("p");
                    note.className = "no-data-message";
                    this.canvas.insertAdjacentElement("afterend", note);
                }
                note.textContent = message;
            }
        }

        formatValue(value) { return new Intl.NumberFormat("ro-RO", {maximumFractionDigits: 2}).format(Number(value)); }
        escape(value) { return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c])); }
    }

    document.addEventListener("DOMContentLoaded", () => { window.sensorMonitoringPanel = new SensorMonitoringPanel(); });
})();
