class EnvironmentPage {
    constructor() {
        this.session = authService?.getSession();
        this.select = document.getElementById("envAstronaut");
        document.getElementById("envRefresh")?.addEventListener("click", () => this.load());
        this.select?.addEventListener("change", () => this.load());
        this.start();
    }
    async start() {
        if (this.session?.role === "DOCTOR") {
            const picker = document.getElementById("envCrewPicker"); picker.hidden = false;
            try { const crew = await apiService.getCrewAstronauts(); this.select.innerHTML = crew.map(p => `<option value="${p.id}">${escapeHtml(p.fullName)}</option>`).join(""); }
            catch (error) { document.getElementById("envMetrics").textContent = `Authorized crew could not be loaded: ${error.message}`; return; }
        }
        await this.load();
    }
    async load() {
        const area = document.getElementById("envMetrics"); area.textContent = "Loading saved environmental measurements…";
        try {
            const id = this.session?.role === "DOCTOR" ? this.select.value : undefined;
            const summary = await apiService.getHealthSummary(id);
            const types = ["RADIATION_EXPOSURE", "OXYGEN_CONCENTRATION", "CO2_CONCENTRATION", "ENVIRONMENT_TEMPERATURE", "HUMIDITY", "CABIN_PRESSURE", "SUIT_PRESSURE"];
            const values = (summary.latest || []).filter(m => types.includes(m.metricType));
            area.innerHTML = values.length ? values.map(m => `<article class="nasa-card"><span class="nasa-tag">${escapeHtml(m.metricType)}</span><h3>${escapeHtml(m.value)} ${escapeHtml(m.unit)}</h3><div class="nasa-meta">${m.source === "SIMULATED" ? "DEMO / SIMULATED" : escapeHtml(m.source || "Source unavailable")} · measured ${m.measuredAt ? new Date(m.measuredAt).toLocaleString("ro-RO") : "time unavailable"}</div></article>`).join("") : '<div class="nasa-empty">No personal environment readings are stored for this astronaut. DONKI is not used to fill missing measurements.</div>';
        } catch (error) { area.className = "nasa-state error"; area.textContent = `Environmental measurements could not be loaded: ${error.message}`; }
    }
}
document.addEventListener("DOMContentLoaded", () => { window.environmentPage = new EnvironmentPage(); });
