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
        } catch (error) { document.getElementById("activityStatus").textContent = `Crew activity could not load: ${error.message}`; document.getElementById("activityStatus").className = "medical-muted error"; }
    }
    async loadItems() {
        const status = document.getElementById("activityStatus"), from = document.getElementById("activityFrom").value, to = document.getElementById("activityTo").value;
        if (!from || !to || from > to) { status.textContent = "Choose a valid date period."; return; }
        if ((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000 > 365) { status.textContent = "Timeline query is limited to 366 days."; return; }
        if (!this.portal.isApi) {
            const selected = document.getElementById("activityAstronaut").value;
            const crew = selected === "ALL" ? this.crew : this.crew.filter(person => String(person.astronautId || person.id) === String(selected));
            const fromTime = Date.parse(`${from}T00:00:00Z`), toTime = Date.parse(`${to}T23:59:59Z`);
            this.items = crew.flatMap(person => (this.portal.demoTimeline?.[person.astronautId || person.id] || [])
                .filter(item => Date.parse(item.timestamp) >= fromTime && Date.parse(item.timestamp) <= toTime)
                .map(item => ({...item,astronautId:person.astronautId||person.id,astronautName:person.fullName||person.name})));
            document.getElementById("activitySource").textContent = "DEMO / SIMULATED";
            status.textContent = `${this.items.length} synthetic check-in records · ${from} to ${to}. Fictional examples only; no clinician actions are fabricated.`;
            this.render(); return;
        }
        status.textContent = "Loading recorded crew events…";
        const selection = document.getElementById("activityAstronaut").value, crew = selection === "ALL" ? this.crew : this.crew.filter(person => String(person.astronautId || person.id) === String(selection));
        const results = await Promise.allSettled(crew.map(person => window.apiService.getHealthTimeline(person.astronautId, {from, to})));
        this.items = results.flatMap((result, index) => result.status === "fulfilled" ? (result.value.items || []).map(item => ({...item, astronautId: crew[index].astronautId, astronautName: crew[index].fullName})) : []);
        const failures = results.filter(result => result.status === "rejected").length;
        status.textContent = `${this.items.length} recorded events · ${from} to ${to}${failures ? ` · ${failures} astronaut timeline(s) unavailable` : ""}. No clinician actions are logged by this endpoint.`;
        this.render();
    }
    render() {
        const astronaut = document.getElementById("activityAstronaut").value, type = document.getElementById("activityType").value;
        const list = this.items.filter(item => (astronaut === "ALL" || String(item.astronautId) === String(astronaut)) && (type === "ALL" || item.eventType === type)).sort((a,b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
        const container = document.getElementById("activityList");
        if (!list.length) { container.innerHTML = `<div class="medical-state">No activity records match the selected period and filters.</div>`; return; }
        container.innerHTML = list.map(item => {
            const metrics = (item.metrics || []).map(metric => `${metric.metricType}: ${metric.value} ${metric.unit}`).join(" · ");
            const alertText = item.alert ? `${item.alert.title || item.alert.type} · ${item.alert.severity || ""} · ${item.alert.status || ""}: ${item.alert.description || ""}` : "";
            const status = item.alert ? `<span class="medical-status ${item.alert.severity === "CRITICAL" ? "RED" : "YELLOW"}">${this.portal.escape(item.alert.severity)} · ${this.portal.escape(item.alert.status)}</span>` : `<span class="medical-activity-badge">RECORDED EVENT</span>`;
            return `<article class="medical-event ${item.alert && ["HIGH","CRITICAL"].includes(item.alert.severity) ? "priority" : ""}"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><strong>${this.portal.escape(item.astronautName || `Astronaut ${item.astronautId}`)} · ${this.portal.escape(item.eventType || "Medical event")}${!this.portal.isApi ? " · DEMO" : ""}</strong>${status}</div><p>${this.portal.date(item.timestamp)}${item.checkInDate ? ` · Check-in date ${this.portal.escape(item.checkInDate)}` : ""}</p><p>${this.portal.escape(metrics || alertText || item.observations || "No metric details attached")}</p></article>`;
        }).join("");
    }
}
document.addEventListener("DOMContentLoaded",()=>{window.medicalActivityPage=new MedicalActivityPage();});
