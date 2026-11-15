class CrewMonitoringPage {
    constructor() {
        if (window.authService?.getCurrentUser?.()?.role === "MISSION_COMMANDER") {
            document.querySelectorAll(".medical-content > .medical-heading, .medical-content > #monitorStatus, .medical-content > .medical-card, .medical-content > .medical-muted").forEach(element => {
                element.hidden = true;
            });
            return;
        }
        this.portal = new MedicalPortalData();
        this.crew = [];
        this.alerts = [];
        this.bind();
        this.load();
    }

    bind() {
        ["crewSearch", "crewStatusFilter", "crewSort"].forEach(id =>
            document.getElementById(id).addEventListener(id === "crewSearch" ? "input" : "change", () => this.render())
        );
        document.getElementById("refreshCrew").addEventListener("click", () => this.load());
    }

    async load() {
        const status = document.getElementById("monitorStatus");
        status.className = "medical-notice";
        status.textContent = "Loading authorized crew data…";
        try {
            const data = await this.portal.loadCrewData();
            this.crew = data.crew;
            this.alerts = data.alerts;
            document.getElementById("monitorSource").textContent = data.source;
            status.textContent = data.source === "DEMO"
                ? "DEMO DATA · statuses and values are simulated examples."
                : "Monitoring data from the authorized crew API. Data freshness is operational metadata, not a clinical threshold.";
            this.render();
        } catch (error) {
            this.crew = [];
            this.alerts = [];
            document.getElementById("monitorSource").textContent = "ERROR";
            status.textContent = `Monitoring endpoint unavailable: ${error.message}`;
            status.className = "medical-notice warning";
            this.render();
        }
    }

    render() {
        const tbody = document.getElementById("crewTable");
        const query = document.getElementById("crewSearch").value.trim().toLowerCase();
        const statusFilter = document.getElementById("crewStatusFilter").value;
        const sort = document.getElementById("crewSort").value;

        let crew = this.crew.filter(person => {
            const id = person.astronautId || person.id;
            const name = person.fullName || person.name || "";
            return (!query || `${name} ${id}`.toLowerCase().includes(query)) &&
                (statusFilter === "ALL" || this.portal.status(person, this.alerts).code === statusFilter);
        });

        crew.sort((a, b) => {
            const aUpdate = Date.parse(this.portal.isApi ? this.portal.lastDataAt(a) || "" : "") || 0;
            const bUpdate = Date.parse(this.portal.isApi ? this.portal.lastDataAt(b) || "" : "") || 0;
            if (sort === "updated") return bUpdate - aUpdate;
            const priority = {RED: 0, YELLOW: 1, GREEN: 2, GRAY: 3};
            return priority[this.portal.status(a, this.alerts).code] - priority[this.portal.status(b, this.alerts).code] || bUpdate - aUpdate;
        });

        if (!crew.length) {
            tbody.innerHTML = `<tr><td colspan="8" class="medical-muted">${this.crew.length ? "No crew members match these filters." : "No authorized roster records available."}</td></tr>`;
            return;
        }

        tbody.innerHTML = crew.map(person => {
            const id = person.astronautId || person.id;
            const status = this.portal.status(person, this.alerts);
            const latest = person.latestMeasurement || [...this.portal.latestMetrics(person.metrics).values()].sort((a, b) => Date.parse(b.measuredAt || "") - Date.parse(a.measuredAt || ""))[0];
            const latestMetric = latest ? `${latest.metricType}: ${latest.value} ${latest.unit || ""}` : "Not available";
            const activeCount = this.portal.isApi ? this.portal.activeAlerts(this.alerts).filter(alert => String(alert.astronautId) === String(id)).length : "DEMO";
            const lastUpdate = this.portal.isApi ? this.portal.lastDataAt(person) : null;
            const age = lastUpdate ? Date.now() - Date.parse(lastUpdate) : null;
            const freshness = age === null ? "Not available" : age > 86400000 ? "Stale · >24h" : "Updated <24h";

            return `<tr>
                <td><span class="medical-status ${status.code}" title="${this.portal.escape(status.reason)}">${status.code}</span></td>
                <td><strong>${this.portal.escape(person.fullName || person.name)}</strong><div class="medical-muted">ID ${this.portal.escape(id)} · ${this.portal.escape(person.missionName || "Mission not available")}</div></td>
                <td>${this.portal.escape(latestMetric)}</td>
                <td>${this.portal.escape(activeCount)}</td>
                <td>${this.portal.date(person.latestCheckInAt)}</td>
                <td>${this.portal.date(lastUpdate)}</td>
                <td>${this.portal.escape(freshness)}</td>
                <td><a class="medical-button" href="medical-profiles.html?id=${encodeURIComponent(id)}">Open profile</a></td>
            </tr>`;
        }).join("");
    }
}

document.addEventListener("DOMContentLoaded", () => {
    window.crewMonitoringPage = new CrewMonitoringPage();
});