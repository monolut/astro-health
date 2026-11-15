class MedicalActivityPage {
    constructor() { this.portal = new MedicalPortalData(); this.crew = []; this.items = []; this.bind(); this.load(); }
    bind() {
        document.getElementById("loadActivity").addEventListener("click", () => this.loadItems());
        ["activityAstronaut", "activityType"].forEach(id => document.getElementById(id).addEventListener("change", () => this.render()));
    }
    async load() {
        try {
            const crew = await this.portal.loadCrewData(); this.crew = crew.crew; document.getElementById("activitySource").textContent = crew.source;
            document.getElementById("activityAstronaut").insertAdjacentHTML("beforeend", this.crew.map(person => `<option value="${this.portal.escape(person.astronautId || person.id)}">${this.portal.escape(person.fullName || person.name)} · ${this.portal.escape(person.astronautId || person.id)}</option>`).join(""));
            const from = new Date(); from.setUTCDate(from.getUTCDate() - 29); document.getElementById("activityFrom").value = this.portal.getLocalDate(29); document.getElementById("activityTo").value = this.portal.getLocalDate(0);
            await this.loadItems();
        } catch (error) { document.getElementById("activityStatus").textContent = `Crew activity could not be loaded: ${error.message}`; document.getElementById("activityStatus").className = "activity-status error"; }
    }
    async loadItems() {
        const status = document.getElementById("activityStatus"), from = document.getElementById("activityFrom").value, to = document.getElementById("activityTo").value;
        if (!from || !to || from > to) { status.textContent = "Select a valid range: the start date must be before the end date."; status.classList.add("error"); return; }
        if ((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000 > 365) { status.textContent = "The timeline range is limited to 366 days."; status.classList.add("error"); return; }
        status.classList.remove("error");
        if (!this.portal.isApi) {
            const selected = document.getElementById("activityAstronaut").value;
            const crew = selected === "ALL" ? this.crew : this.crew.filter(person => String(person.astronautId || person.id) === String(selected));
            const fromTime = Date.parse(`${from}T00:00:00Z`), toTime = Date.parse(`${to}T23:59:59Z`);
            this.items = crew.flatMap(person => (this.portal.demoTimeline?.[person.astronautId || person.id] || [])
                .filter(item => Date.parse(item.timestamp) >= fromTime && Date.parse(item.timestamp) <= toTime)
                .map(item => ({...item, astronautId: person.astronautId || person.id, astronautName: person.fullName || person.name})));
            document.getElementById("activitySource").textContent = "DEMO / SIMULATED";
            status.textContent = `${this.items.length} demo records · ${from} – ${to}. Fictional data; clinician actions are not simulated.`;
            this.render(); return;
        }
        status.textContent = "Loading recorded events…";
        const selection = document.getElementById("activityAstronaut").value, crew = selection === "ALL" ? this.crew : this.crew.filter(person => String(person.astronautId || person.id) === String(selection));
        const results = await Promise.allSettled(crew.map(person => window.apiService.getHealthTimeline(person.astronautId, {from, to})));
        this.items = results.flatMap((result, index) => result.status === "fulfilled" ? (result.value.items || []).map(item => ({...item, astronautId: crew[index].astronautId, astronautName: crew[index].fullName})) : []);
        const failures = results.filter(result => result.status === "rejected").length;
        status.textContent = `${this.items.length} recorded events · ${from} – ${to}${failures ? ` · timeline unavailable for ${failures} astronaut(s)` : ""}. This endpoint does not log clinician actions.`;
        this.render();
    }
    render() {
        const astronaut = document.getElementById("activityAstronaut").value, type = document.getElementById("activityType").value;
        const list = this.items.filter(item => (astronaut === "ALL" || String(item.astronautId) === String(astronaut)) && (type === "ALL" || item.eventType === type)).sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
        const container = document.getElementById("activityList");
        if (!list.length) { container.innerHTML = `<div class="medical-state">No events found for the selected period and filters.</div>`; return; }
        container.innerHTML = list.map(item => {
            const metrics = (item.metrics || []).map(metric => `${metric.metricType}: ${metric.value} ${metric.unit}`).join(" · ");
            const alertText = item.alert ? `${item.alert.title || item.alert.type} · ${item.alert.severity || ""} · ${item.alert.status || ""}: ${item.alert.description || ""}` : "";
            const status = item.alert ? `<span class="medical-status ${item.alert.severity === "CRITICAL" ? "RED" : "YELLOW"}">${this.portal.escape(item.alert.severity)} · ${this.portal.escape(item.alert.status)}</span>` : `<span class="medical-activity-badge">RECORDED EVENT</span>`;
            const eventName = ({MORNING_CHECK_IN: "Morning check-in", AFTERNOON_CHECK_IN: "Afternoon check-in", EVENING_CHECK_IN: "Evening check-in", QUICK_UPDATE: "Quick update", MEDICAL_ALERT: "Medical alert"})[item.eventType] || item.eventType || "Medical event";
            return `<article class="medical-event ${item.alert && ["HIGH", "CRITICAL"].includes(item.alert.severity) ? "priority" : ""}"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><strong>${this.portal.escape(item.astronautName || `Astronaut ${item.astronautId}`)} · ${this.portal.escape(eventName)}${!this.portal.isApi ? " · DEMO" : ""}</strong>${status}</div><p>${this.portal.date(item.timestamp)}${item.checkInDate ? ` · Check-in date: ${this.portal.escape(item.checkInDate)}` : ""}</p><p>${this.portal.escape(metrics || alertText || item.observations || "No measurement details attached.")}</p></article>`;
        }).join("");
    }
}
document.addEventListener("DOMContentLoaded", () => { window.medicalActivityPage = new MedicalActivityPage(); });