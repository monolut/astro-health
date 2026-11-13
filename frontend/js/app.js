class App {
    constructor() {
        this.currentAstronautId = "ast-01";
        this.init();
    }

    async init() {
        document.getElementById("apiModeToggle")?.addEventListener("change", () => {
            this.currentAstronautId = null;
            this.init();
        });
        const user = window.authService?.getCurrentUser();

        let astronauts;
        try {
            astronauts = apiService.isApiMode ? await apiService.getAstronauts() : DEMO_DATA.astronauts;
        } catch (error) {
            astronauts = [];
            const alerts = document.getElementById("alertsList");
            if (alerts) alerts.textContent = `API indisponibilă: ${error.message}. Datele demo nu sunt afișate în modul API.`;
        }
        const select = document.getElementById("astronautSelect");
        if (select) {
            select.innerHTML = "";
            astronauts.forEach(ast => {
                const option = document.createElement("option");
                option.value = ast.id;
                option.textContent = `${ast.fullName || ast.name} (${ast.role || "Astronaut"})`;
                select.appendChild(option);
            });

            select.addEventListener("change", (e) => {
                this.currentAstronautId = e.target.value;
                this.loadData();
            });
        }

        if (apiService.isApiMode && user?.astronautId) this.currentAstronautId = user.astronautId;
        else if (select?.options.length) this.currentAstronautId = select.value;
        if (select && this.currentAstronautId) select.value = this.currentAstronautId;

        await this.loadData();
    }

    async loadData() {
        if (!this.currentAstronautId) return;
        try {
            const metrics = apiService.isApiMode ? await apiService.getMetrics(this.currentAstronautId) : null;
            const vitals = apiService.isApiMode ? this.latestVitals(metrics) : DEMO_DATA.vitals[this.currentAstronautId];
            this.renderVitals(vitals);
            this.renderAlerts(apiService.isApiMode ? [{
                timestamp: "BACKEND",
                level: "info",
                message: "Alertele nu sunt încă disponibile prin API."
            }] : DEMO_DATA.alerts);
            const alertWidget = document.getElementById("dashboardAlertsContent");
            if (apiService.isApiMode && alertWidget) alertWidget.textContent = "Alertele nu sunt disponibile în backend. Nu există o evaluare de risc derivată din API.";
        } catch (error) {
            this.renderVitals(null);
            this.renderAlerts([{
                level: "warning",
                timestamp: "SYSTEM",
                message: `Date indisponibile din API: ${error.message}`
            }]);
        }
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
            bloodPressure: sys && dia ? {value: `${sys.value}/${dia.value}`, unit: "mmHg", status: "recorded"} : null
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
            {key: "sleep", label: "Durată Somn"}, {key: "mood", label: "Stare Emoțională"},
            {key: "stress", label: "Nivel Stres"}, {key: "fatigue", label: "Oboseală"}
        ];

        if (!vitals || typeof vitals !== "object") {
            grid.innerHTML = `<div class="metric-card"><div class="metric-title">${apiService.isApiMode ? "Date indisponibile" : "Date demo indisponibile"}</div><div class="metric-value">UNAVAILABLE</div><div class="metric-status">${apiService.isApiMode ? "Reîncearcă după conectarea backendului" : "Date demonstrative indisponibile"}</div></div>`;
            return;
        }
        mapping.forEach(m => {
            const item = vitals[m.key];
            if (!item) return;

            const card = document.createElement("div");
            card.className = "metric-card";
            card.innerHTML = `
                <div class="metric-title">${escapeHtml(m.label)}</div>
                <div class="metric-value">${escapeHtml(item.value)} <span style="font-size:0.9rem; color:var(--text-muted);">${escapeHtml(item.unit)}</span></div>
                <div class="metric-status status-${escapeHtml(item.status)}">${escapeHtml(item.status).toUpperCase()}</div>
                <div style="font-size:.7rem;color:var(--text-muted)">Stocat prin API · sursă măsurătoare: ${escapeHtml(item.source || "necunoscută")}</div>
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
