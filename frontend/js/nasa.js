class NasaDataPage {
    constructor() {
        this.events = document.getElementById("eventList");
        this.studies = document.getElementById("studyList");
        this.isPage = Boolean(this.events && this.studies);
        this.bind();
        if (this.isPage) this.loadAll();
        this.loadDashboardContext();
        this.loadEmbeddedContext();
    }
    bind() {
        document.getElementById("refreshEvents")?.addEventListener("click", () => this.loadEvents());
        document.getElementById("studySearch")?.addEventListener("submit", event => { event.preventDefault(); this.loadStudies(); });
        document.getElementById("eventType")?.addEventListener("change", () => this.loadEvents());
        document.getElementById("syncDonki")?.addEventListener("click", () => this.sync("DONKI"));
        document.getElementById("syncOsdr")?.addEventListener("click", () => this.sync("OSDR"));
    }
    async loadAll() { await Promise.allSettled([this.loadEvents(), this.loadStudies(), this.loadStatuses()]); }
    async loadEvents() {
        const state = document.getElementById("eventState"); if (state) { state.className = "nasa-state"; state.textContent = "Loading saved NASA events…"; }
        try {
            const type = document.getElementById("eventType")?.value || undefined;
            const rows = await apiService.getNasaEvents({type});
            if (this.events) {
                this.events.innerHTML = rows.length ? rows.map(row => this.eventCard(row)).join("") : '<div class="nasa-empty">No NASA DONKI events are stored yet. A doctor can start a sync; saved data remains available if NASA is offline.</div>';
                state.textContent = `${rows.length} stored events · NASA DONKI · refreshed ${new Date().toLocaleString("ro-RO")}`;
            }
            this.renderDashboardEvents(rows);
        } catch (error) { if (state) { state.className = "nasa-state error"; state.textContent = `NASA events could not be loaded: ${error.message}`; } }
    }
    async loadStudies() {
        const state = document.getElementById("studyState"); if (state) { state.className = "nasa-state"; state.textContent = "Searching saved OSDR metadata…"; }
        try {
            const rows = await apiService.getNasaStudies({q: document.getElementById("studyQuery")?.value, category: document.getElementById("studyCategory")?.value, mission: document.getElementById("studyMission")?.value});
            if (this.studies) { this.studies.innerHTML = rows.length ? rows.map(row => this.studyCard(row)).join("") : '<div class="nasa-empty">No matching NASA OSDR studies are stored yet. Run an OSDR sync or broaden the search.</div>'; state.textContent = `${rows.length} matching metadata records · NASA OSDR · Retrieved records show their own timestamp.`; }
        } catch (error) { if (state) { state.className = "nasa-state error"; state.textContent = `OSDR research could not be loaded: ${error.message}`; } }
    }
    async loadStatuses() {
        for (const source of ["DONKI", "OSDR"]) try {
            const status = await apiService.getNasaSyncStatus(source);
            const p = document.getElementById(`${source.toLowerCase()}Status`), time = document.getElementById(`${source.toLowerCase()}Retrieved`);
            if (p) p.textContent = status.status === "NEVER" ? "No successful synchronization recorded." : `${status.status}${status.errorSummary ? ` · ${status.errorSummary}` : ""} · ${status.recordsImported} new records in last sync`;
            if (time) time.textContent = status.lastSuccessAt ? `Last success ${new Date(status.lastSuccessAt).toLocaleString("ro-RO")}` : status.lastAttemptAt ? `Last attempt ${new Date(status.lastAttemptAt).toLocaleString("ro-RO")}` : "Not synchronized";
        } catch (error) { const p = document.getElementById(`${source.toLowerCase()}Status`); if (p) p.textContent = `Status unavailable: ${error.message}`; }
        const doctor = authService?.getSession()?.role === "DOCTOR";
        ["syncDonki", "syncOsdr"].forEach(id => { const button = document.getElementById(id); if (button) button.hidden = !doctor; });
    }
    async sync(source) {
        const button = document.getElementById(source === "DONKI" ? "syncDonki" : "syncOsdr"); if (!button) return;
        button.disabled = true; const old = button.textContent; button.textContent = "Syncing…";
        try { const result = await apiService.syncNasa(source); if (source === "DONKI") await this.loadEvents(); else await this.loadStudies(); await this.loadStatuses(); if (result.status === "ERROR") alert(`${source}: ${result.errorSummary}`); }
        catch (error) { alert(`NASA sync failed: ${error.message}`); }
        finally { button.disabled = false; button.textContent = old; }
    }
    eventCard(row) {
        const link = this.safeNasaLink(row.sourceUrl, "NASA event source ↗");
        return `<article class="nasa-card"><span class="nasa-tag">${escapeHtml(row.eventType)}${row.classification ? ` · ${escapeHtml(row.classification)}` : ""}</span><h3>${escapeHtml(row.title)}</h3><p>${escapeHtml(row.description || "NASA event record; optional description not provided.")}</p><div class="nasa-meta">Start: ${this.date(row.eventDate)}${row.peakTime ? ` · Peak ${this.date(row.peakTime)}` : ""}${row.endTime ? ` · End ${this.date(row.endTime)}` : ""}${row.location ? ` · ${escapeHtml(row.location)}` : ""}<br>${row.associatedEvents ? `Associated events: ${escapeHtml(row.associatedEvents)}<br>` : ""}Retrieved: ${this.date(row.retrievedAt)} · ${escapeHtml(row.source)}</div><p>${link || "NASA DONKI"}</p></article>`;
    }
    studyCard(row) {
        return `<article class="nasa-card"><span class="nasa-tag">${escapeHtml(row.category || "SPACE BIOLOGY")}</span><h3>${escapeHtml(row.title)}</h3><p>${escapeHtml(row.description || "NASA repository metadata does not include a description for this record.")}</p><div class="nasa-meta">${escapeHtml(row.accession)}${row.mission ? ` · Mission: ${escapeHtml(row.mission)}` : ""}${row.organism ? ` · Organism: ${escapeHtml(row.organism)}` : ""}<br>Metadata retrieved ${this.date(row.retrievedAt)} · ${escapeHtml(row.source)}</div>${row.publicationReferences ? `<p class="nasa-meta">Publication metadata: ${escapeHtml(row.publicationReferences)}</p>` : ""}<p>${this.safeNasaLink(row.sourceUrl, "Open OSDR metadata / files ↗") || "OSDR source link unavailable"}</p><small>Research metadata; not an astronaut measurement or clinical finding.</small></article>`;
    }
    date(value) { return value ? new Date(value).toLocaleString("ro-RO") : "not provided by NASA"; }
    safeNasaLink(value, label) { try { const url = new URL(value); return url.protocol === "https:" && (url.hostname === "nasa.gov" || url.hostname.endsWith(".nasa.gov")) ? `<a href="${escapeHtml(url.href)}" target="_blank" rel="noopener">${label}</a>` : ""; } catch (_) { return ""; } }
    renderDashboardEvents(rows) {
        const container = document.getElementById("dashboardNasaEvents"); if (!container) return;
        container.innerHTML = rows?.length ? rows.slice(0, 2).map(row => `<div class="nasa-mini-event"><strong>${escapeHtml(row.eventType)} · ${escapeHtml(row.title)}</strong><small>${this.date(row.eventDate)} · NASA DONKI</small></div>`).join("") : "Nu există evenimente NASA salvate. Mediul spațial nu indică doza personală de radiații.";
    }
    async loadDashboardContext() { if (!document.getElementById("dashboardNasaEvents")) return; try { this.renderDashboardEvents(await apiService.getNasaEvents({})); } catch (error) { document.getElementById("dashboardNasaEvents").textContent = `Contextul NASA nu este disponibil: ${error.message}`; } }
    async loadEmbeddedContext() {
        const eventsBox = document.getElementById("nasaContextEvents"), researchBox = document.getElementById("nasaContextResearch");
        if (!eventsBox && !researchBox) return;
        const tasks = [];
        if (eventsBox) tasks.push(apiService.getNasaEvents({}).then(rows => { eventsBox.innerHTML = rows.length ? rows.slice(0, 4).map(row => this.eventCard(row)).join("") : '<div class="nasa-empty">No stored NASA DONKI events. No radiation dose is inferred.</div>'; }).catch(error => { eventsBox.textContent = `NASA event context unavailable: ${error.message}`; }));
        if (researchBox) tasks.push(apiService.getNasaStudies({size: 5}).then(rows => { researchBox.innerHTML = rows.length ? rows.map(row => this.studyCard(row)).join("") : '<div class="nasa-empty">No OSDR research metadata stored yet.</div>'; }).catch(error => { researchBox.textContent = `NASA research context unavailable: ${error.message}`; }));
        await Promise.allSettled(tasks);
    }
}
document.addEventListener("DOMContentLoaded", () => { window.nasaDataPage = new NasaDataPage(); });
