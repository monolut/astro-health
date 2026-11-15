class App {
    constructor() {
        this.currentAstronautId = "ast-01";
        this.init();
    }

    async init() {
        const user = window.authService?.getCurrentUser();
        this.user = user;
        const userName = user?.fullName || user?.email?.split?.("@")[0] || "astronaut";
        const nameTarget = document.getElementById("dashboardUserName");
        if (nameTarget) nameTarget.textContent = userName;
        const missionDay = document.getElementById("missionDay");
        if (missionDay) missionDay.textContent = DEMO_DATA.mission?.day ?? "—";
        if (apiService.isApiMode) {
            if (user?.role === "DOCTOR") {
                const controls = document.getElementById("dashboardCrewControls");
                const select = document.getElementById("dashboardAstronautSelect");
                if (controls) controls.hidden = false;
                try {
                    this.astronauts = await apiService.getCrewAstronauts();
                    if (select) {
                        select.innerHTML = this.astronauts.map(ast => `<option value="${escapeHtml(ast.id)}">${escapeHtml(ast.fullName)}</option>`).join("");
                        this.currentAstronautId = this.astronauts[0]?.id || null;
                        select.addEventListener("change", () => { this.currentAstronautId = select.value; this.loadData(); });
                        select.value = String(this.currentAstronautId || "");
                    }
                } catch (error) {
                    this.astronauts = [];
                    const alerts = document.getElementById("alertsList");
                    if (alerts) alerts.textContent = `Could not load crew: ${error.message}`;
                }
            } else {
                this.currentAstronautId = user?.role === "ASTRONAUT" ? user.astronautId : null;
            }
        } else {
            this.astronauts = DEMO_DATA.astronauts;
            this.currentAstronautId = this.astronauts.find(astronaut =>
                astronaut.id === user?.astronautId || astronaut.userId === user?.id || astronaut.name === user?.fullName
            )?.id || this.astronauts[0]?.id || null;
        }

        await this.loadData();
    }

    async loadData() {
        if (!this.currentAstronautId && apiService.isApiMode) {
            this.renderVitals(null);
            this.renderAlerts([{level: "info", timestamp: "API", message: this.user?.role === "DOCTOR" ? "Select an astronaut from the authorized crew roster." : "Health data is available only during an astronaut session."}]);
            this.renderDashboardCheckins(null, "Select a crew astronaut to view data.");
            return;
        }
        try {
            let metrics = null;
            if (apiService.isApiMode) {
                const summary = await apiService.getHealthSummary(this.currentAstronautId);
                this.healthSummary = summary;
                metrics = [...(summary.history || []), ...(summary.latest || [])]
                    .sort((a, b) => new Date(b.measuredAt) - new Date(a.measuredAt));
            }
            const vitals = apiService.isApiMode ? this.latestVitals(metrics) : DEMO_DATA.vitals[this.currentAstronautId];
            this.renderVitals(vitals);
            if (apiService.isApiMode && this.user?.role === "ASTRONAUT") {
                try { this.renderDashboardCheckins(await apiService.getTodayCheckIns()); }
                catch (error) { this.renderDashboardCheckins(null, error.message); }
            } else if (apiService.isApiMode) this.renderDashboardCheckins(null, "The doctor check-ins endpoint is unavailable.");
            else this.renderDashboardCheckins(null, "Backend check-in statuses are available only in API Mode.");
            const alertWidget = document.getElementById("dashboardAlertsContent");
            if (apiService.isApiMode && this.user?.role === "DOCTOR") {
                const alerts = await apiService.getDoctorAlerts();
                const crewAlerts = alerts.filter(alert => String(alert.astronautId) === String(this.currentAstronautId));
                this.renderAlerts(crewAlerts.map(alert => ({timestamp: alert.createdAt, level: alert.severity, message: `${alert.title} · ${alert.status}`})));
                if (alertWidget) this.renderAlertWidget(crewAlerts);
            } else if (apiService.isApiMode) {
                try {
                    const alerts = await apiService.getAstronautAlerts();
                    this.renderAlerts(alerts.map(alert => ({timestamp: alert.createdAt, level: alert.severity, message: `${alert.title} · ${alert.status}`})));
                    if (alertWidget) {
                        const active = alerts.filter(alert => alert.status !== "RESOLVED");
                        alertWidget.innerHTML = active.length
                            ? active.slice(0, 4).map(alert => `<div class="alert-item"><strong>${escapeHtml(alert.severity)} · ${escapeHtml(alert.title)}</strong><br><span>${escapeHtml(alert.status)} · ${escapeHtml(alert.createdAt)}</span></div>`).join("")
                            : "No active alerts returned by the backend. Absence of alerts does not confirm a nominal state.";
                    }
                } catch (error) {
                    this.renderAlerts([{timestamp: "API", level: "warning", message: `Could not load alerts: ${error.message}`}]);
                    if (alertWidget) alertWidget.textContent = `Could not load alerts: ${error.message}`;
                }
            } else {
                this.renderAlerts(DEMO_DATA.alerts);
                const key = `astra_smart_alerts_${this.currentAstronautId}`;
                try {
                    const alerts = JSON.parse(localStorage.getItem(key) || "[]").filter(alert => alert.status !== "RESOLVED");
                    this.renderAlertWidget(alerts);
                } catch {
                    this.renderAlertWidget([]);
                }
            }
        } catch (error) {
            this.renderVitals(null);
            this.renderAlerts([{
                level: "warning",
                timestamp: "SYSTEM",
                message: `Data unavailable from API: ${error.message}`
            }]);
        }
    }

    renderAlertWidget(alerts) {
        const container = document.getElementById("dashboardAlertsContent");
        if (!container) return;
        const active = alerts.filter(alert => alert.status !== "RESOLVED");
        if (!active.length) {
            container.innerHTML = '<p class="dashboard-alert-empty">No active observations for the selected profile. Absence of alerts does not confirm a medical state.</p>';
            return;
        }
        container.replaceChildren(...active.slice(0, 2).map(alert => {
            const row = document.createElement("div");
            row.className = "dashboard-alert-item";
            row.dataset.severity = String(alert.severity || alert.level || "INFO").toUpperCase();
            const indicator = document.createElement("span");
            indicator.className = "alert-indicator";
            const message = document.createElement("p");
            message.textContent = `${alert.severity || alert.level || "Observation"} · ${alert.title || alert.message || "Untitled alert"}`;
            row.append(indicator, message);
            return row;
        }));
    }

    renderDashboardCheckins(checkins, error = "") {
        const container = document.getElementById("dashboardCheckinsContent");
        if (!container) return;
        if (!Array.isArray(checkins)) {
            container.innerHTML = `<p class="dashboard-alert-empty">${escapeHtml(error || "Check-in status is unavailable.")}</p><p class="checkin-footer">You can log how you feel from the Self-Assessment page. Click anywhere on this card to open it.</p>`;
            return;
        }
        const completed = new Set(checkins.map(item => item.type));
        const steps = [["MORNING", "Morning"], ["AFTERNOON", "Afternoon"], ["EVENING", "Evening"]];
        container.innerHTML = `<div class="checkin-steps">${steps.map(([type, label]) => `<div class="checkin-step${completed.has(type) ? " is-complete" : ""}"><span class="checkin-step-mark">${completed.has(type) ? "✓" : "·"}</span><span>${label}</span></div>`).join("")}</div><p class="checkin-footer">${completed.size ? `${completed.size} of 3 check-ins recorded today.` : "No check-ins recorded today."} Click anywhere on this card to open it.</p>`;
    }

    latestVitals(metrics) {
        const latest = {};
        (metrics || []).forEach((metric) => {
            if (!latest[metric.metricType]) latest[metric.metricType] = metric;
        });
        const card = (type, status = "recorded") => latest[type] ? {
            value: latest[type].value,
            unit: latest[type].unit,
            status,
            measuredAt: latest[type].measuredAt,
            source: latest[type].source
        } : null;
        const sys = latest.BLOOD_PRESSURE_SYSTOLIC, dia = latest.BLOOD_PRESSURE_DIASTOLIC;
        return {
            heartRate: card("HEART_RATE"), spo2: card("SPO2"), sleep: card("SLEEP_DURATION"),
            mood: card("MOOD_LEVEL"), stress: card("STRESS_LEVEL"), fatigue: card("FATIGUE_LEVEL"),
            temperature: card("BODY_TEMPERATURE"), glucose: card("BLOOD_GLUCOSE"),
            cardiovascular: card("CARDIOVASCULAR_STATUS"),
            sleepQuality: card("SLEEP_QUALITY"), recovery: card("RECOVERY_SCORE"),
            wellbeing: card("WELLBEING_LEVEL"), exercise: card("EXERCISE_DURATION"),
            weight: card("BODY_WEIGHT"), bmi: card("BMI"), boneDensity: card("BONE_DENSITY"), muscleMass: card("MUSCLE_MASS"),
            water: card("WATER_INTAKE"), nutrition: card("NUTRITION_SCORE"), hydration: card("HYDRATION_STATUS"),
            calories: card("CALORIE_INTAKE"),
            radiation: card("RADIATION_EXPOSURE"), oxygen: card("OXYGEN_CONCENTRATION"), co2: card("CO2_CONCENTRATION"),
            cabinTemperature: card("ENVIRONMENT_TEMPERATURE"), cabinHumidity: card("HUMIDITY"), cabinPressure: card("CABIN_PRESSURE"),
            bloodPressure: sys && dia ? {value: `${sys.value}/${dia.value}`, unit: "mmHg", status: "recorded", measuredAt: sys.measuredAt, source: sys.source} : null
        };
    }

    renderVitals(vitals) {
        const grid = document.getElementById("metricsGrid");
        if (!grid) return;
        grid.innerHTML = "";

        const mapping = [
            {key: "heartRate", label: "Heart rate", accent: "#50d8df"},
            {key: "spo2", label: "Blood oxygen", accent: "#66c9c3"},
            {key: "bloodPressure", label: "Blood pressure", accent: "#86a8df"},
            {key: "temperature", label: "Body temperature", accent: "#d9a977"}
        ];

        if (!vitals || typeof vitals !== "object") {
            grid.innerHTML = `<div class="vital-placeholder">${apiService.isApiMode ? "Data is currently unavailable. Try again after connecting to the backend." : "Demo data is currently unavailable."}</div>`;
            return;
        }
        mapping.forEach(m => {
            const item = vitals[m.key];
            if (!item && !apiService.isApiMode) return;

            const card = document.createElement("div");
            card.className = "dashboard-vital-card";
            card.style.setProperty("--vital-accent", m.accent);
            if (!item) {
                card.innerHTML = `<div class="vital-label">${escapeHtml(m.label)}</div><div class="vital-reading"><strong>—</strong></div><div class="vital-meta"><span class="vital-status-dot"></span>No measurement available</div>`;
                grid.appendChild(card);
                return;
            }
            const time = item.measuredAt ? new Date(item.measuredAt).toLocaleString("en-GB", {dateStyle: "short", timeStyle: "short"}) : "timestamp unavailable";
            card.innerHTML = `<div class="vital-label">${escapeHtml(m.label)}</div><div class="vital-reading"><strong>${escapeHtml(item.value)}</strong><span>${escapeHtml(item.unit || "")}</span></div><div class="vital-meta"><span class="vital-status-dot"></span>${item.source === "SIMULATED" ? "DEMO · " : ""}${escapeHtml(time)}</div>`;
            grid.appendChild(card);
        });
        const dates = mapping.map(item => vitals[item.key]?.measuredAt).filter(Boolean).map(value => new Date(value).getTime()).filter(Number.isFinite);
        const updated = document.getElementById("dashboardUpdatedAt");
        if (updated) updated.textContent = dates.length ? new Date(Math.max(...dates)).toLocaleTimeString("en-GB", {hour: "2-digit", minute: "2-digit"}) : (apiService.isApiMode ? "Awaiting data" : "Demo data");
    }

    renderAlerts(alerts) {
        const list = document.getElementById("alertsList");
        if (!list) return;
        list.innerHTML = "";
        alerts.forEach(alert => {
            const div = document.createElement("div");
            div.className = `alert-item ${alert.level}`;
            div.textContent = `[${alert.timestamp}] ${alert.message}`;
            list.appendChild(div);
        });
    }
}

document.addEventListener("DOMContentLoaded", () => {
    window.appInstance = new App();
});
