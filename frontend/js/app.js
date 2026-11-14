class App {
    constructor() {
        this.currentAstronautId = "ast-01";
        this.init();
    }

    async init() {
        const user = window.authService?.getCurrentUser();
        this.user = user;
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
                    if (alerts) alerts.textContent = `Echipajul nu s-a putut încărca: ${error.message}`;
                }
            } else {
                this.currentAstronautId = user?.role === "ASTRONAUT" ? user.astronautId : null;
            }
        } else {
            this.astronauts = DEMO_DATA.astronauts;
            this.currentAstronautId = this.astronauts[0]?.id || null;
        }

        await this.loadData();
    }

    async loadData() {
        if (!this.currentAstronautId && apiService.isApiMode) {
            this.renderVitals(null);
            this.renderAlerts([{level:"info",timestamp:"API",message:this.user?.role === "DOCTOR" ? "Alege un astronaut din rosterul echipajului autorizat." : "Datele de sănătate sunt disponibile doar pentru sesiunea unui astronaut."}]);
            this.renderDashboardCheckins(null, "Selectează un astronaut din echipaj pentru a vedea datele.");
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
            } else if (apiService.isApiMode) this.renderDashboardCheckins(null, "Endpointul check-in-urilor pentru medic nu este disponibil.");
            else this.renderDashboardCheckins(null, "Statusurile Check-in backend sunt disponibile numai în API Mode.");
            const alertWidget = document.getElementById("dashboardAlertsContent");
            if (apiService.isApiMode && this.user?.role === "DOCTOR") {
                const alerts = await apiService.getDoctorAlerts();
                const crewAlerts = alerts.filter(alert => String(alert.astronautId) === String(this.currentAstronautId));
                this.renderAlerts(crewAlerts.map(alert => ({timestamp:alert.createdAt, level:alert.severity, message:`${alert.title} · ${alert.status}`})));
                if (alertWidget) this.renderAlertWidget(crewAlerts);
            } else if (apiService.isApiMode) {
                try {
                    const alerts = await apiService.getAstronautAlerts();
                    this.renderAlerts(alerts.map(alert => ({timestamp:alert.createdAt,level:alert.severity,message:`${alert.title} · ${alert.status}`})));
                    if (alertWidget) {
                        const active = alerts.filter(alert => alert.status !== "RESOLVED");
                        alertWidget.innerHTML = active.length
                            ? active.slice(0, 4).map(alert => `<div class="alert-item"><strong>${escapeHtml(alert.severity)} · ${escapeHtml(alert.title)}</strong><br><span>${escapeHtml(alert.status)} · ${escapeHtml(alert.createdAt)}</span></div>`).join("")
                            : "Nu sunt alerte active returnate de backend. Lipsa alertelor nu confirmă o stare nominală.";
                    }
                } catch (error) {
                    this.renderAlerts([{timestamp:"API",level:"warning",message:`Alertele nu s-au putut încărca: ${error.message}`}]);
                    if (alertWidget) alertWidget.textContent = `Alertele nu s-au putut încărca: ${error.message}`;
                }
            } else {
                this.renderAlerts(DEMO_DATA.alerts);
            }
        } catch (error) {
            this.renderVitals(null);
            this.renderAlerts([{
                level: "warning",
                timestamp: "SYSTEM",
                message: `Date indisponibile din API: ${error.message}`
            }]);
        }
    }

    renderAlertWidget(alerts) {
        const container = document.getElementById("dashboardAlertsContent");
        if (!container) return;
        const active = alerts.filter(alert => alert.status !== "RESOLVED");
        if (!active.length) { container.textContent = "Nu sunt alerte active returnate de backend pentru acest astronaut."; return; }
        container.innerHTML = active.slice(0, 4).map(alert => `<div class="alert-item"><strong>${escapeHtml(alert.severity)} · ${escapeHtml(alert.title)}</strong><br><span>${escapeHtml(alert.status)} · ${escapeHtml(alert.createdAt)}</span></div>`).join("");
    }

    renderDashboardCheckins(checkins, error = "") {
        const container = document.getElementById("dashboardCheckinsContent");
        if (!container) return;
        if (!Array.isArray(checkins)) { container.textContent = error || "Status indisponibil."; return; }
        const completed = new Set(checkins.map(item => item.type));
        container.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px">${["MORNING","AFTERNOON","EVENING"].map(type => `<div class="metric-card"><strong>${type}</strong><div>${completed.has(type) ? "Finalizat" : "În așteptare"}</div></div>`).join("")}</div><a href="assessment.html" style="display:inline-block;margin-top:10px;color:var(--accent-cyan)">Deschide Check-ins →</a>`;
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
            {key: "heartRate", label: "Ritm Cardiac"},
            {key: "spo2", label: "Oxigen (SpO2)"},
            {key: "bloodPressure", label: "Tensiune Arterială"},
            {key: "temperature", label: "Temperatură"}, {key: "glucose", label: "Glicemie"}, {key: "cardiovascular", label: "Status cardiovascular · scor"},
            {key: "weight", label: "Greutate"}, {key: "bmi", label: "BMI"}, {key: "boneDensity", label: "Densitate osoasă"}, {key: "muscleMass", label: "Masă musculară"},
            {key: "sleep", label: "Durată Somn"}, {key: "sleepQuality", label: "Calitate Somn"},
            {key: "recovery", label: "Recuperare"}, {key: "exercise", label: "Exercițiu"},
            {key: "mood", label: "Stare Emoțională"}, {key: "wellbeing", label: "Stare de bine"},
            {key: "stress", label: "Nivel Stres"}, {key: "fatigue", label: "Oboseală"},
            {key: "water", label: "Hidratare · aport apă"}, {key: "calories", label: "Aport caloric"}, {key: "nutrition", label: "Scor nutriție"}, {key: "hydration", label: "Status hidratare"},
            {key: "radiation", label: "Expunere radiații"}, {key: "oxygen", label: "Oxigen cabină"}, {key: "co2", label: "CO₂ cabină"},
            {key: "cabinTemperature", label: "Temperatură cabină"}, {key: "cabinHumidity", label: "Umiditate cabină"}, {key: "cabinPressure", label: "Presiune cabină"}
        ];

        if (!vitals || typeof vitals !== "object") {
            grid.innerHTML = `<div class="metric-card"><div class="metric-title">${apiService.isApiMode ? "Date indisponibile" : "Date demo indisponibile"}</div><div class="metric-value">UNAVAILABLE</div><div class="metric-status">${apiService.isApiMode ? "Reîncearcă după conectarea backendului" : "Date demonstrative indisponibile"}</div></div>`;
            return;
        }
        mapping.forEach(m => {
            const item = vitals[m.key];
            if (!item && !apiService.isApiMode) return;

            const card = document.createElement("div");
            card.className = "metric-card";
            if (!item) {
                card.innerHTML = `<div class="metric-title">${escapeHtml(m.label)}</div><div class="metric-value">Not available</div><div class="metric-status">Nicio măsurătoare returnată de backend</div>`;
                grid.appendChild(card);
                return;
            }
            card.innerHTML = `
                <div class="metric-title">${escapeHtml(m.label)}</div>
                <div class="metric-value">${escapeHtml(item.value)} <span style="font-size:0.9rem; color:var(--text-muted);">${escapeHtml(item.unit)}</span></div>
                <div class="metric-status status-${escapeHtml(item.status)}">${escapeHtml(item.status).toUpperCase()}</div>
                <div style="font-size:.7rem;color:var(--text-muted)">${item.source === "SIMULATED" ? "DEMO · simulare" : "Sursă"}: ${escapeHtml(item.source || "necunoscută")} · ${escapeHtml(item.measuredAt ? new Date(item.measuredAt).toLocaleString("ro-RO") : "timp indisponibil")}</div>
            `;
            grid.appendChild(card);
        });
        if (!grid.children.length) grid.innerHTML = `<div class="metric-card"><div class="metric-title">Măsurători</div><div class="metric-value">${apiService.isApiMode ? "Niciuna disponibilă" : "N/A"}</div><div class="metric-status">${apiService.isApiMode ? "Backendul nu a returnat date pentru acest utilizator" : "Nu există date demo pentru profil"}</div></div>`;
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
