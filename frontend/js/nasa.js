class NasaDataPage {
    constructor() {
        this.events = document.getElementById("eventList");
        this.studies = document.getElementById("studyList");
        this.isPage = Boolean(this.events && this.studies);
        this.latestSync = null;
        this.renderLocalReferences(window.NASA_REFERENCE_DATA || [], "Catalog local de rezervă inclus în aplicație.");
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
        const state = document.getElementById("eventState"); if (state) { state.className = "nasa-state"; state.textContent = "Se încarcă evenimentele NASA salvate…"; }
        try {
            const type = document.getElementById("eventType")?.value || undefined;
            const rows = await apiService.getNasaEvents({type});
            if (this.events) {
                this.events.innerHTML = rows.length ? rows.map(row => this.eventCard(row)).join("") : '<div class="nasa-empty">Nu există încă evenimente DONKI în arhiva locală. Un medic poate porni sincronizarea; ghidul local de context rămâne disponibil între sincronizări.</div>';
                if (state) state.textContent = `${rows.length} ${rows.length === 1 ? "eveniment găsit" : "evenimente găsite"} · NASA DONKI · consultat ${new Date().toLocaleString("ro-RO")}`;
            }
            const count = document.getElementById("storedEventCount"); if (count) count.textContent = String(rows.length);
            this.renderDashboardEvents(rows);
            const updated = document.getElementById("nasaPageUpdated"); if (updated) updated.textContent = new Date().toLocaleString("ro-RO");
        } catch (error) { if (state) { state.className = "nasa-state error"; state.textContent = `Nu am putut încărca arhiva DONKI: ${error.message}. Biblioteca locală de context este disponibilă mai sus.`; } const count = document.getElementById("storedEventCount"); if (count) count.textContent = "indisponibil"; }
    }
    async loadStudies() {
        const state = document.getElementById("studyState"); if (state) { state.className = "nasa-state"; state.textContent = "Se caută în metadatele OSDR salvate…"; }
        try {
            const rows = await apiService.getNasaStudies({q: document.getElementById("studyQuery")?.value, category: document.getElementById("studyCategory")?.value, mission: document.getElementById("studyMission")?.value});
            if (this.studies) { this.studies.innerHTML = rows.length ? rows.map(row => this.studyCard(row)).join("") : '<div class="nasa-empty">Nu există rezultate pentru filtrele alese. Încearcă alt termen sau categorie; un medic poate sincroniza metadatele NASA OSDR.</div>'; if (state) state.textContent = `${rows.length} ${rows.length === 1 ? "înregistrare potrivită" : "înregistrări potrivite"} · NASA OSDR · data preluării este afișată în fiecare fișă.`; }
            const count = document.getElementById("storedStudyCount"); if (count) count.textContent = String(rows.length);
        } catch (error) { if (state) { state.className = "nasa-state error"; state.textContent = `Nu am putut încărca metadatele OSDR: ${error.message}. Ghidul local de context rămâne disponibil.`; } const count = document.getElementById("storedStudyCount"); if (count) count.textContent = "indisponibil"; }
    }
    async loadStatuses() {
        for (const source of ["DONKI", "OSDR"]) try {
            const status = await apiService.getNasaSyncStatus(source);
            const p = document.getElementById(`${source.toLowerCase()}Status`), time = document.getElementById(`${source.toLowerCase()}Retrieved`);
            if (p) p.textContent = status.status === "NEVER" ? "Nu s-a sincronizat încă. Biblioteca explicativă locală este disponibilă." : `${status.status === "OK" ? "Conectat" : "Ultima sincronizare a eșuat"}${status.errorSummary ? ` · ${status.errorSummary}` : ""} · ${status.recordsImported || 0} înregistrări noi la ultima sincronizare`;
            if (time) time.textContent = status.lastSuccessAt ? `Ultima reușită · ${new Date(status.lastSuccessAt).toLocaleString("ro-RO")}` : status.lastAttemptAt ? `Ultima încercare · ${new Date(status.lastAttemptAt).toLocaleString("ro-RO")}` : "Așteaptă prima sincronizare";
            if (status.lastSuccessAt && (!this.latestSync || new Date(status.lastSuccessAt) > this.latestSync)) this.latestSync = new Date(status.lastSuccessAt);
            if (status.status === "ERROR") time?.classList.add("sync-error"); else time?.classList.remove("sync-error");
        } catch (error) { const p = document.getElementById(`${source.toLowerCase()}Status`); if (p) p.textContent = `Starea sursei este momentan indisponibilă: ${error.message}`; }
        const doctor = authService?.getSession()?.role === "DOCTOR";
        ["syncDonki", "syncOsdr"].forEach(id => { const button = document.getElementById(id); if (button) button.hidden = !doctor; });
        const last = document.getElementById("nasaLastRefresh"); if (last) last.textContent = this.latestSync ? this.latestSync.toLocaleDateString("ro-RO") : "Fără date încă";
    }
    async sync(source) {
        const button = document.getElementById(source === "DONKI" ? "syncDonki" : "syncOsdr"); if (!button) return;
        button.disabled = true; const old = button.innerHTML; button.textContent = "Se sincronizează…";
        try { const result = await apiService.syncNasa(source); if (source === "DONKI") await this.loadEvents(); else await this.loadStudies(); await this.loadStatuses(); if (result.status === "ERROR") this.showSyncMessage(source, result.errorSummary || "Verifică starea sursei."); }
        catch (error) { this.showSyncMessage(source, error.message || "Sincronizarea nu a reușit."); }
        finally { button.disabled = false; button.innerHTML = old; }
    }
    showSyncMessage(source, message) { const state = document.getElementById(source === "DONKI" ? "eventState" : "studyState"); if (state) { state.className = "nasa-state error"; state.textContent = `Sincronizarea ${source} nu a reușit: ${message}. Datele deja salvate și ghidul local sunt în continuare disponibile.`; } }
    async loadLocalReferences() {
        try {
            const rows = await apiService.getNasaReferences();
            if (rows?.length) this.renderLocalReferences(rows, "Bibliotecă încărcată din baza locală PostgreSQL · conținut curatoriat, fără evenimente simulate.");
            else this.renderLocalReferences(window.NASA_REFERENCE_DATA || [], "Baza locală nu are încă teme de referință; este afișat catalogul inclus în aplicație.");
        } catch (_) {
            this.renderLocalReferences(window.NASA_REFERENCE_DATA || [], "Backend-ul este indisponibil; este afișat catalogul local inclus în aplicație.");
        }
    }
    renderLocalReferences(rows, message) {
        const list = document.getElementById("referenceList");
        const count = document.getElementById("localReferenceCount"); if (count) count.textContent = `${rows.length} teme`;
        const state = document.getElementById("referenceCatalogStatus"); if (state) state.textContent = message;
        if (!list) return;
        list.innerHTML = rows.map(row => `<article class="nasa-reference-card"><span class="reference-group">${escapeHtml(row.category || row.group || "NASA · CONTEXT")}</span><h3>${escapeHtml(row.title)}</h3><p>${escapeHtml(row.summary)}</p><div class="reference-use"><strong>La ce ajută</strong>${escapeHtml(row.relevance || row.use || "Context științific pentru explorarea datelor NASA.")}</div><div class="reference-limit"><strong>Limită de interpretare</strong>${escapeHtml(row.limitation || row.limit || "Nu reprezintă o măsurătoare medicală personală.")}</div><a href="${escapeHtml(row.sourceUrl || row.source || "https://api.nasa.gov/")}" target="_blank" rel="noopener">${escapeHtml(row.sourceLabel || "NASA") } ↗</a></article>`).join("");
    }
    eventCard(row) {
        const link = this.safeNasaLink(row.sourceUrl, "NASA event source ↗");
        const types = {FLR:"Erupție solară",CME:"Ejecție coronală",GST:"Furtună geomagnetică",SEP:"Particule energetice",IPS:"Șoc interplanetar"};
        return `<article class="nasa-card"><span class="nasa-tag">${escapeHtml(types[row.eventType] || row.eventType)}${row.classification ? ` · ${escapeHtml(row.classification)}` : ""}</span><h3>${escapeHtml(row.title)}</h3><p>${escapeHtml(row.description || "NASA nu a furnizat o descriere pentru această înregistrare.")}</p><div class="nasa-meta">Început: ${this.date(row.eventDate)}${row.peakTime ? ` · Maxim ${this.date(row.peakTime)}` : ""}${row.endTime ? ` · Sfârșit ${this.date(row.endTime)}` : ""}${row.location ? ` · ${escapeHtml(row.location)}` : ""}<br>${row.associatedEvents ? `Evenimente asociate: ${escapeHtml(row.associatedEvents)}<br>` : ""}Preluat: ${this.date(row.retrievedAt)} · ${escapeHtml(row.source)}</div><p>${link || "NASA DONKI"}</p></article>`;
    }
    studyCard(row) {
        const categories = {CARDIOVASCULAR:"Cardiovascular",BONE_DENSITY:"Oase și densitate osoasă",MUSCLE:"Mușchi",SLEEP:"Somn și ritm circadian",BEHAVIORAL_HEALTH:"Sănătate comportamentală",NUTRITION_METABOLISM:"Nutriție și metabolism",RADIATION:"Biologie și radiații",MICROGRAVITY:"Microgravitație",OTHER_SPACE_BIOLOGY:"Alte teme de biologie spațială"};
        return `<article class="nasa-card"><span class="nasa-tag">${escapeHtml(categories[row.category] || row.category || "Biologie spațială")}</span><h3>${escapeHtml(row.title)}</h3><p>${escapeHtml(row.description || "NASA nu a inclus o descriere în metadatele acestui studiu.")}</p><div class="nasa-meta">Accesie ${escapeHtml(row.accession)}${row.mission ? ` · Misiune: ${escapeHtml(row.mission)}` : ""}${row.organism ? ` · Organism: ${escapeHtml(row.organism)}` : ""}<br>Metadate preluate ${this.date(row.retrievedAt)} · ${escapeHtml(row.source)}</div>${row.publicationReferences ? `<p class="nasa-meta">Referințe publicații: ${escapeHtml(row.publicationReferences)}</p>` : ""}<p>${this.safeNasaLink(row.sourceUrl, "Deschide înregistrarea OSDR ↗") || "Legătura originală OSDR nu este disponibilă"}</p><small>Metadate de cercetare; nu sunt măsurători individuale sau constatări clinice.</small></article>`;
    }
    date(value) { return value ? new Date(value).toLocaleString("ro-RO") : "nespecificat de NASA"; }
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
