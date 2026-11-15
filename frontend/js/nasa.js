class NasaDataPage {
    constructor() {
        this.events = document.getElementById("eventList");
        this.studies = document.getElementById("studyList");
        this.isPage = Boolean(this.events && this.studies);
        this.latestSync = null;
        this.renderLocalReferences(window.NASA_REFERENCE_DATA || [], "Fallback local catalog included in the application.");
        this.bind();
        if (this.isPage) this.loadAll();
        if (this.isPage) this.loadLocalReferences();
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
        const state = document.getElementById("eventState"); if (state) { state.className = "nasa-state"; state.textContent = "Loading stored NASA events…"; }
        try {
            const type = document.getElementById("eventType")?.value || undefined;
            const rows = await apiService.getNasaEvents({type});
            if (this.events) {
                this.events.innerHTML = rows.length ? rows.map(row => this.eventCard(row)).join("") : '<div class="nasa-empty">No DONKI events in the local archive yet. A clinician can trigger synchronization; the local context guide remains available between syncs.</div>';
                if (state) state.textContent = `${rows.length} ${rows.length === 1 ? "event found" : "events found"} · NASA DONKI · checked ${new Date().toLocaleString("en-GB")}`;
            }
            const count = document.getElementById("storedEventCount"); if (count) count.textContent = String(rows.length);
            this.renderDashboardEvents(rows);
            const updated = document.getElementById("nasaPageUpdated"); if (updated) updated.textContent = new Date().toLocaleString("en-GB");
        } catch (error) { if (state) { state.className = "nasa-state error"; state.textContent = `Could not load DONKI archive: ${error.message}. The local context library is available above.`; } const count = document.getElementById("storedEventCount"); if (count) count.textContent = "unavailable"; }
    }
    async loadStudies() {
        const state = document.getElementById("studyState"); if (state) { state.className = "nasa-state"; state.textContent = "Searching stored OSDR metadata…"; }
        try {
            const rows = await apiService.getNasaStudies({q: document.getElementById("studyQuery")?.value, category: document.getElementById("studyCategory")?.value, mission: document.getElementById("studyMission")?.value});
            if (this.studies) { this.studies.innerHTML = rows.length ? rows.map(row => this.studyCard(row)).join("") : '<div class="nasa-empty">No results found for the selected filters. Try another term or category; a clinician can synchronize NASA OSDR metadata.</div>'; if (state) state.textContent = `${rows.length} ${rows.length === 1 ? "matching record" : "matching records"} · NASA OSDR · retrieval date is displayed on each card.`; }
            const count = document.getElementById("storedStudyCount"); if (count) count.textContent = String(rows.length);
        } catch (error) { if (state) { state.className = "nasa-state error"; state.textContent = `Could not load OSDR metadata: ${error.message}. The local context guide remains available.`; } const count = document.getElementById("storedStudyCount"); if (count) count.textContent = "unavailable"; }
    }
    async loadStatuses() {
        for (const source of ["DONKI", "OSDR"]) try {
            const status = await apiService.getNasaSyncStatus(source);
            const p = document.getElementById(`${source.toLowerCase()}Status`), time = document.getElementById(`${source.toLowerCase()}Retrieved`);
            if (p) p.textContent = status.status === "NEVER" ? "Not synchronized yet. The local explanatory library is available." : `${status.status === "OK" ? "Connected" : "Last sync failed"}${status.errorSummary ? ` · ${status.errorSummary}` : ""} · ${status.recordsImported || 0} new records on last sync`;
            if (time) time.textContent = status.lastSuccessAt ? `Last success · ${new Date(status.lastSuccessAt).toLocaleString("en-GB")}` : status.lastAttemptAt ? `Last attempt · ${new Date(status.lastAttemptAt).toLocaleString("en-GB")}` : "Awaiting first sync";
            if (status.lastSuccessAt && (!this.latestSync || new Date(status.lastSuccessAt) > this.latestSync)) this.latestSync = new Date(status.lastSuccessAt);
            if (status.status === "ERROR") time?.classList.add("sync-error"); else time?.classList.remove("sync-error");
        } catch (error) { const p = document.getElementById(`${source.toLowerCase()}Status`); if (p) p.textContent = `Source status is currently unavailable: ${error.message}`; }
        const doctor = authService?.getSession()?.role === "DOCTOR";
        ["syncDonki", "syncOsdr"].forEach(id => { const button = document.getElementById(id); if (button) button.hidden = !doctor; });
        const last = document.getElementById("nasaLastRefresh"); if (last) last.textContent = this.latestSync ? this.latestSync.toLocaleDateString("en-GB") : "No data yet";
    }
    async sync(source) {
        const button = document.getElementById(source === "DONKI" ? "syncDonki" : "syncOsdr"); if (!button) return;
        button.disabled = true; const old = button.innerHTML; button.textContent = "Synchronizing…";
        try { const result = await apiService.syncNasa(source); if (source === "DONKI") await this.loadEvents(); else await this.loadStudies(); await this.loadStatuses(); if (result.status === "ERROR") this.showSyncMessage(source, result.errorSummary || "Check source status."); }
        catch (error) { this.showSyncMessage(source, error.message || "Synchronization failed."); }
        finally { button.disabled = false; button.innerHTML = old; }
    }
    showSyncMessage(source, message) { const state = document.getElementById(source === "DONKI" ? "eventState" : "studyState"); if (state) { state.className = "nasa-state error"; state.textContent = `${source} synchronization failed: ${message}. Previously stored data and the local guide remain available.`; } }
    async loadLocalReferences() {
        try {
            const rows = await apiService.getNasaReferences();
            if (rows?.length) this.renderLocalReferences(rows, "Library loaded from local PostgreSQL database · curated content, no simulated events.");
            else this.renderLocalReferences(window.NASA_REFERENCE_DATA || [], "Local database has no reference topics yet; displaying the catalog bundled with the application.");
        } catch (_) {
            this.renderLocalReferences(window.NASA_REFERENCE_DATA || [], "Backend is unavailable; displaying the local catalog bundled with the application.");
        }
    }
    renderLocalReferences(rows, message) {
        const list = document.getElementById("referenceList");
        const count = document.getElementById("localReferenceCount"); if (count) count.textContent = `${rows.length} topics`;
        const state = document.getElementById("referenceCatalogStatus"); if (state) state.textContent = message;
        if (!list) return;
        list.innerHTML = rows.map(row => `<article class="nasa-reference-card"><span class="reference-group">${escapeHtml(row.category || row.group || "NASA · CONTEXT")}</span><h3>${escapeHtml(row.title)}</h3><p>${escapeHtml(row.summary)}</p><div class="reference-use"><strong>How it helps</strong>${escapeHtml(row.relevance || row.use || "Scientific context for exploring NASA data.")}</div><div class="reference-limit"><strong>Interpretation limit</strong>${escapeHtml(row.limitation || row.limit || "Does not represent a personal medical measurement.")}</div><a href="${escapeHtml(row.sourceUrl || row.source || "https://api.nasa.gov/")}" target="_blank" rel="noopener">${escapeHtml(row.sourceLabel || "NASA") } ↗</a></article>`).join("");
    }
    eventCard(row) {
        const link = this.safeNasaLink(row.sourceUrl, "NASA event source ↗");
        const types = {FLR:"Solar Flare",CME:"Coronal Mass Ejection",GST:"Geomagnetic Storm",SEP:"Solar Energetic Particles",IPS:"Interplanetary Shock"};
        return `<article class="nasa-card"><span class="nasa-tag">${escapeHtml(types[row.eventType] || row.eventType)}${row.classification ? ` · ${escapeHtml(row.classification)}` : ""}</span><h3>${escapeHtml(row.title)}</h3><p>${escapeHtml(row.description || "NASA did not provide a description for this record.")}</p><div class="nasa-meta">Start: ${this.date(row.eventDate)}${row.peakTime ? ` · Peak ${this.date(row.peakTime)}` : ""}${row.endTime ? ` · End ${this.date(row.endTime)}` : ""}${row.location ? ` · ${escapeHtml(row.location)}` : ""}<br>${row.associatedEvents ? `Associated events: ${escapeHtml(row.associatedEvents)}<br>` : ""}Retrieved: ${this.date(row.retrievedAt)} · ${escapeHtml(row.source)}</div><p>${link || "NASA DONKI"}</p></article>`;
    }
    studyCard(row) {
        const categories = {CARDIOVASCULAR:"Cardiovascular",BONE_DENSITY:"Bone & Bone Density",MUSCLE:"Muscle",SLEEP:"Sleep & Circadian Rhythm",BEHAVIORAL_HEALTH:"Behavioral Health",NUTRITION_METABOLISM:"Nutrition & Metabolism",RADIATION:"Biology & Radiation",MICROGRAVITY:"Microgravity",OTHER_SPACE_BIOLOGY:"Other Space Biology Topics"};
        return `<article class="nasa-card"><span class="nasa-tag">${escapeHtml(categories[row.category] || row.category || "Space Biology")}</span><h3>${escapeHtml(row.title)}</h3><p>${escapeHtml(row.description || "NASA did not include a description in this study's metadata.")}</p><div class="nasa-meta">Accession ${escapeHtml(row.accession)}${row.mission ? ` · Mission: ${escapeHtml(row.mission)}` : ""}${row.organism ? ` · Organism: ${escapeHtml(row.organism)}` : ""}<br>Metadata retrieved ${this.date(row.retrievedAt)} · ${escapeHtml(row.source)}</div>${row.publicationReferences ? `<p class="nasa-meta">Publication references: ${escapeHtml(row.publicationReferences)}</p>` : ""}<p>${this.safeNasaLink(row.sourceUrl, "Open OSDR record ↗") || "Original OSDR link unavailable"}</p><small>Research metadata; not individual measurements or clinical findings.</small></article>`;
    }
    date(value) { return value ? new Date(value).toLocaleString("en-GB") : "unspecified by NASA"; }
    safeNasaLink(value, label) { try { const url = new URL(value); return url.protocol === "https:" && (url.hostname === "nasa.gov" || url.hostname.endsWith(".nasa.gov")) ? `<a href="${escapeHtml(url.href)}" target="_blank" rel="noopener">${label}</a>` : ""; } catch (_) { return ""; } }
    renderDashboardEvents(rows) {
        const container = document.getElementById("dashboardNasaEvents"); if (!container) return;
        container.innerHTML = rows?.length ? rows.slice(0, 2).map(row => `<div class="nasa-mini-event"><strong>${escapeHtml(row.eventType)} · ${escapeHtml(row.title)}</strong><small>${this.date(row.eventDate)} · NASA DONKI</small></div>`).join("") : "No stored NASA events. Space weather does not indicate personal radiation dose.";
    }
    async loadDashboardContext() { if (!document.getElementById("dashboardNasaEvents")) return; try { this.renderDashboardEvents(await apiService.getNasaEvents({})); } catch (error) { document.getElementById("dashboardNasaEvents").textContent = `NASA context is unavailable: ${error.message}`; } }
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