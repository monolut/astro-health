class SmartAlertsManager {
    constructor() {
        const user = window.authService?.getCurrentUser?.();
        const linked = DEMO_DATA.astronauts?.find(astronaut => astronaut.userId === user?.id || astronaut.name === user?.fullName);
        this.currentAstronautId = linked?.id || "ast-01";
        this.storageKeyAlerts = "astra_smart_alerts";
        this.backendReadOnly = false;
        this.init();
    }

    async init() {
        if (window.apiService?.isApiMode) {
            await this.initBackendAlerts();
            return;
        }
        this.setAlertsSource("demo", "Mod demonstrativ", "Date exemplificative · nu sunt monitorizare live");
        const astronauts = DEMO_DATA.astronauts;
        const select = document.getElementById("astronautSelect");
        if (select) {
            select.innerHTML = "";
            astronauts.forEach(ast => {
                const opt = document.createElement("option");
                opt.value = ast.id;
                opt.textContent = `${ast.name} (${ast.role})`;
                if (ast.id === this.currentAstronautId) opt.selected = true;
                select.appendChild(opt);
            });

            select.addEventListener("change", (e) => {
                this.currentAstronautId = e.target.value;
                this.renderAll();
            });
        }
        const astronautFilter = document.getElementById("filterAstronaut");
        if (astronautFilter) {
            astronautFilter.innerHTML = '<option value="ALL">Tot echipajul</option>' + astronauts.map(ast => `<option value="${escapeHtml(ast.id)}">${escapeHtml(ast.name)}</option>`).join("");
            astronautFilter.addEventListener("change", () => this.renderAll());
        }

        document.getElementById("filterSeverity")?.addEventListener("change", () => this.renderActiveAlerts());
        document.getElementById("filterSource")?.addEventListener("change", () => this.renderActiveAlerts());
        document.getElementById("runEvaluationBtn")?.addEventListener("click", () => {
            const count = this.evaluateRules();
            const status = document.getElementById("backendAlertsStatus");
            if (status) status.textContent = `${count} semnale demonstrative au fost evaluate și salvate local. Sunt exemple, nu rezultate clinice.`;
        });

        this.initDefaultAlertsIfNeeded();
        this.renderAll();
    }

    async initBackendAlerts() {
        this.backendAlerts = [];
        const user = window.authService?.getCurrentUser();
        const status = document.getElementById("backendAlertsStatus");
        const evaluate = document.getElementById("runEvaluationBtn");
        if (evaluate) evaluate.hidden = true;
        document.getElementById("filterSeverity")?.addEventListener("change", () => this.renderBackendAlerts());
        document.getElementById("filterSource")?.addEventListener("change", () => this.renderBackendAlerts());
        document.getElementById("filterAstronaut")?.addEventListener("change", () => this.renderBackendAlerts());
        const astronautSelect = document.getElementById("astronautSelect");
        const astronautFilter = document.getElementById("filterAstronaut");
        const demoProfileLabel = astronautSelect?.closest("label");
        if (demoProfileLabel) demoProfileLabel.hidden = true;
        if (user?.role === "ASTRONAUT") {
            this.backendReadOnly = true;
            if (astronautFilter?.parentElement) astronautFilter.parentElement.hidden = true;
            if (status) status.textContent = "Se încarcă alertele asociate profilului tău…";
            try {
                this.backendAlerts = await window.apiService.getAstronautAlerts();
                this.setAlertsSource("api", "Alerte personale din backend", `${this.backendAlerts.length} înregistrări · vizualizare read-only`);
                if (status) status.textContent = "Afișăm alertele returnate pentru profilul autentificat. Confirmarea și rezolvarea sunt gestionate de echipa medicală.";
                this.populateBackendMetricFilter();
                this.renderBackendAlerts();
            } catch (error) {
                this.setAlertsSource("unavailable", "Alertele nu s-au încărcat", "Verifică conexiunea sau profilul autentificat");
                if (status) status.textContent = `Alertele personale nu s-au putut încărca: ${error.message}`;
                document.getElementById("activeAlertsContainer").innerHTML = `<div class="alerts-empty">Nu am putut încărca alertele. Încearcă din nou după verificarea conexiunii.</div>`;
            }
            return;
        }
        if (user?.role !== "DOCTOR") {
            this.backendReadOnly = true;
            this.setAlertsSource("unavailable", "Profil neautorizat", "Autentifică-te pentru a consulta alertele");
            if (status) status.textContent = "Nu există un profil autentificat cu acces la această listă.";
            return;
        }
        if (status) status.textContent = "Se încarcă alertele echipajului din backend…";
        try {
            const [alertsResult, crewResult] = await Promise.allSettled([window.apiService.getDoctorAlerts(), window.apiService.getCrewAstronauts()]);
            if (alertsResult.status === "rejected") throw alertsResult.reason;
            this.backendAlerts = alertsResult.value;
            this.backendReadOnly = false;
            this.setAlertsSource("api", "Centru medical conectat", `${this.backendAlerts.length} alerte · acțiunile sunt înregistrate de backend`);
            if (status) status.textContent = "Alertele și severitatea sunt furnizate de logica backend. Confirmările și rezolvările sunt salvate în sistem.";
            if (astronautFilter && crewResult.status === "fulfilled") {
                astronautFilter.innerHTML = '<option value="ALL">Tot echipajul</option>' + crewResult.value.map(person => `<option value="${escapeHtml(person.id)}">${escapeHtml(person.fullName)} · ${escapeHtml(person.id)}</option>`).join("");
            }
            this.populateBackendMetricFilter();
            this.renderBackendAlerts();
        } catch (error) {
            this.setAlertsSource("unavailable", "Alertele nu s-au încărcat", "Verifică conexiunea sau accesul");
            if (status) status.textContent = `Alertele backend nu s-au putut încărca: ${error.message}`;
            document.getElementById("activeAlertsContainer").innerHTML = `<div class="alerts-empty">Nu am putut încărca alertele echipajului. Verifică starea backendului și accesul contului.</div>`;
        }
    }

    setAlertsSource(state, title, description) {
        const badge = document.getElementById("alertsSourceBadge");
        if (!badge) return;
        badge.dataset.state = state;
        const strong = badge.querySelector("strong"), small = badge.querySelector("small");
        if (strong) strong.textContent = title;
        if (small) small.textContent = description;
    }

    populateBackendMetricFilter() {
        const source = document.getElementById("filterSource");
        if (!source) return;
        const types = [...new Set((this.backendAlerts || []).map(alert => alert.metricType).filter(Boolean))];
        source.innerHTML = '<option value="ALL">Toate valorile</option>' + types.map(type => `<option value="${escapeHtml(type)}">${escapeHtml(String(type).replaceAll("_", " "))}</option>`).join("");
    }

    renderBackendAlerts() {
        const alerts = this.backendAlerts || [];
        const severity = document.getElementById("filterSeverity")?.value || "ALL";
        const metricType = document.getElementById("filterSource")?.value || "ALL";
        const astronautId = document.getElementById("filterAstronaut")?.value || "ALL";
        const filtered = alerts.filter(alert => (severity === "ALL" || alert.severity === severity) && (metricType === "ALL" || alert.metricType === metricType) && (astronautId === "ALL" || String(alert.astronautId) === String(astronautId)));
        const active = filtered.filter(alert => alert.status !== "RESOLVED");
        const resolved = filtered.filter(alert => alert.status === "RESOLVED");
        const critical = active.filter(alert => ["CRITICAL", "HIGH"].includes(alert.severity)).length;
        const stats = document.getElementById("overviewGrid");
        if (stats) stats.innerHTML = `<div class="metric-card"><div class="metric-title">Alerte active</div><div class="metric-val">${active.length}</div><small>ne-rezolvate</small></div><div class="metric-card priority-stat"><div class="metric-title">Prioritate ridicată / critică</div><div class="metric-val">${critical}</div><small>necesită revizuire atentă</small></div><div class="metric-card pending-stat"><div class="metric-title">Neconfirmate</div><div class="metric-val">${active.filter(alert => alert.status === "ACTIVE").length}</div><small>așteaptă confirmarea medicului</small></div><div class="metric-card resolved-stat"><div class="metric-title">Rezolvate</div><div class="metric-val">${resolved.length}</div><small>în intervalul filtrat</small></div>`;
        this.renderBackendAlertList("activeAlertsContainer", active, false);
        this.renderBackendAlertList("resolvedAlertsContainer", resolved, true);
    }

    renderBackendAlertList(containerId, alerts, resolved) {
        const container = document.getElementById(containerId);
        if (!container) return;
        container.innerHTML = "";
        if (!alerts.length) { container.innerHTML = `<div class="alerts-empty">${resolved ? "Nu există alerte rezolvate în selecția curentă." : "Nu sunt alerte active returnate pentru această selecție. Absența alertelor nu confirmă o stare medicală nominală."}</div>`; return; }
        const priority = {CRITICAL:0,HIGH:1,MEDIUM:2,LOW:3,INFO:4};
        alerts.sort((a,b) => resolved
            ? (Date.parse(b.resolvedAt || b.createdAt || "") || 0) - (Date.parse(a.resolvedAt || a.createdAt || "") || 0)
            : (priority[a.severity] ?? 5) - (priority[b.severity] ?? 5) || (Date.parse(b.createdAt || "") || 0) - (Date.parse(a.createdAt || "") || 0));
        alerts.forEach(alert => {
            const card = document.createElement("article");
            const safeSeverity = ["INFO", "LOW", "MEDIUM", "HIGH", "CRITICAL"].includes(String(alert.severity).toUpperCase()) ? String(alert.severity).toLowerCase() : "info";
            card.className = `alerts-record severity-${safeSeverity}${resolved ? " is-resolved" : ""}`;
            const time = alert.createdAt || alert.measuredAt;
            const sourceName = alert.source === "SIMULATED" ? "DEMO / simulat" : alert.source || "sursă indisponibilă";
            const value = alert.metricValue == null ? "" : `<span class="alerts-record-value">${escapeHtml(alert.metricType || "Măsurătoare")}: ${escapeHtml(alert.metricValue)} ${escapeHtml(alert.metricUnit || "")}</span>`;
            const crew = alert.astronautName || (alert.astronautId ? `Astronaut ${alert.astronautId}` : "Profil personal");
            card.innerHTML = `<div class="alerts-record-head"><div class="alerts-record-title"><span class="alerts-severity-badge badge-${safeSeverity}">${alert.source === "SIMULATED" ? "DEMO · " : ""}${escapeHtml(alert.severity || "INFO")}</span><h3>${escapeHtml(alert.title || "Alertă fără titlu")}</h3></div><span class="alerts-state-chip">${escapeHtml(String(alert.status || "ACTIVE").replaceAll("_", " "))}</span></div><p class="alerts-record-description">${escapeHtml(alert.description || "Nu este disponibilă o descriere pentru această alertă.")}</p><div class="alerts-record-meta"><span>👤 ${escapeHtml(crew)}</span>${value}<span>◷ ${escapeHtml(time ? new Date(time).toLocaleString("ro-RO") : "Moment indisponibil")}</span><span>↗ ${escapeHtml(sourceName)}</span></div>`;
            if (!resolved && alert.source !== "SIMULATED" && !this.backendReadOnly) {
                const actions = document.createElement("div");
                actions.className = "alerts-record-actions";
                if (alert.status === "ACTIVE") actions.innerHTML += '<button type="button" class="alerts-action alerts-ack backend-alert-ack">Confirmă primirea</button>';
                actions.innerHTML += '<button type="button" class="alerts-action alerts-resolve backend-alert-resolve">Marchează rezolvată</button>';
                actions.querySelector(".backend-alert-ack")?.addEventListener("click", () => this.updateBackendAlert(alert.id, "acknowledge"));
                actions.querySelector(".backend-alert-resolve")?.addEventListener("click", () => this.updateBackendAlert(alert.id, "resolve"));
                card.appendChild(actions);
            }
            container.appendChild(card);
        });
    }

    async updateBackendAlert(id, action) {
        const status = document.getElementById("backendAlertsStatus");
        if (status) status.textContent = "Se actualizează alerta în backend…";
        try {
            const saved = action === "acknowledge" ? await window.apiService.acknowledgeDoctorAlert(id) : await window.apiService.resolveDoctorAlert(id);
            this.backendAlerts = this.backendAlerts.map(alert => alert.id === saved.id ? saved : alert);
            if (status) status.textContent = "Statusul alertei a fost actualizat și salvat de backend.";
            this.renderBackendAlerts();
        } catch (error) {
            if (status) status.textContent = `Actualizarea nu a reușit: ${error.message}`;
        }
    }

    getAlerts() {
        try {
            const data = localStorage.getItem(`${this.storageKeyAlerts}_${this.currentAstronautId}`);
            if (!data) return [];
            const parsed = JSON.parse(data);
            return Array.isArray(parsed) ? parsed : [];
        } catch (e) {
            return [];
        }
    }

    getAllDemoAlerts() {
        return (DEMO_DATA.astronauts || []).flatMap(astronaut => {
            try {
                const parsed = JSON.parse(localStorage.getItem(`${this.storageKeyAlerts}_${astronaut.id}`) || "[]");
                return Array.isArray(parsed) ? parsed : [];
            } catch (_) { return []; }
        });
    }

    saveAlerts(alerts) {
        localStorage.setItem(`${this.storageKeyAlerts}_${this.currentAstronautId}`, JSON.stringify(alerts));
    }

    initDefaultAlertsIfNeeded() {
        const now = Date.now();
        (DEMO_DATA.astronauts || []).forEach((astronaut, index) => {
            let existing = [];
            try { existing = JSON.parse(localStorage.getItem(`${this.storageKeyAlerts}_${astronaut.id}`) || "[]"); } catch (_) {}
            if (Array.isArray(existing) && existing.length) return;
            const alerts = (() => {
                const vital = DEMO_DATA.vitals?.[astronaut.id] || {};
                const scenarios = [
                    index === 0
                        ? {title:"Short sleep trend · review example",severity:"MEDIUM",category:"Sleep metrics",triggerParam:"Sleep duration",observedVal:"5.4 h average · DEMO",baselineVal:"7.2 h example baseline",sourceModule:"Sleep",description:"Fictional demonstration scenario based on several short synthetic sleep records. Not a diagnosis or clinical threshold."}
                        : index === 1
                            ? {title:"Pulse variation · review example",severity:"LOW",category:"Telemetry",triggerParam:"Heart rate",observedVal:`${vital.heartRate?.value ?? 88} bpm · DEMO`,baselineVal:"Personal demo range 68–82 bpm",sourceModule:"Telemetry",description:"Fictional demonstration scenario. Review the timestamp and measurement context before interpreting this value."}
                            : {title:"Recovery trend · review example",severity:"LOW",category:"Exercise",triggerParam:"Recovery score",observedVal:"78% · DEMO",baselineVal:"Personal demo range 80–88%",sourceModule:"Exercise",description:"Fictional demonstration scenario comparing recent synthetic recovery records with an example personal baseline."},
                    {title:"Routine data review · example",severity:"INFO",category:"Medical Assessment",triggerParam:"Daily check-in",observedVal:"Latest check-in recorded · DEMO",baselineVal:"Routine review",sourceModule:"Medical Assessment",description:"Synthetic activity example showing how a routine event appears in the alert workflow. No clinical concern is inferred."}
                ];
                return scenarios.map((scenario, scenarioIndex) => ({
                    id:`demo-${astronaut.id}-alert-${scenarioIndex+1}`, astronautId:astronaut.id,
                    title:`DEMO · ${scenario.title}`, severity:scenario.severity, category:scenario.category,
                    description:`DEMO / SIMULATED · ${scenario.description}`, triggerParam:scenario.triggerParam,
                    observedVal:scenario.observedVal, baselineVal:scenario.baselineVal,
                    timestamp:new Date(now-(index*3+scenarioIndex+1)*3600000).toISOString().replace("T"," ").slice(0,19)+" UTC",
                    sourceModule:scenario.sourceModule, sourceType:"DEMO DATA",
                    recommendedSteps:"Review the source record and follow the mission's approved clinical workflow. This example does not provide a diagnosis or treatment recommendation.",
                    status:scenarioIndex===0?"NEW":"ACKNOWLEDGED", escalationHistory:["Created as a fictional demonstration record."]
                }));
            })();
            localStorage.setItem(`${this.storageKeyAlerts}_${astronaut.id}`, JSON.stringify(alerts));
        });
    }

    evaluateRules() {
        let alerts = this.getAlerts();
        const priorRules = new Map(alerts.filter((alert) => alert.ruleGenerated).map((alert) => [alert.ruleKey, alert]));
        alerts = alerts.filter((alert) => !alert.ruleGenerated);
        const vitals = DEMO_DATA.vitals?.[this.currentAstronautId] || null;
        const now = new Date().toISOString();
        let generated = 0;
        if (vitals) {
            Object.entries(vitals).forEach(([key, metric]) => {
                if (!["warning", "critical"].includes(metric.status)) return;
                const old = priorRules.get(`vital-${key}`);
                alerts.unshift({
                    id: old?.id || `rule-${this.currentAstronautId}-${key}`,
                    ruleKey: `vital-${key}`,
                    ruleGenerated: true,
                    title: `Indicator demo: ${key}`,
                    severity: metric.status === "critical" ? "CRITICAL" : "MEDIUM",
                    category: "Telemetry",
                    description: `DEMO DATA: statusul simulat al câmpului ${key} este ${metric.status}. Aceasta nu este o clasificare clinică.`,
                    triggerParam: key,
                    observedVal: `${metric.value} ${metric.unit}`,
                    baselineVal: "Status demo nominal",
                    timestamp: now,
                    sourceModule: "Telemetry",
                    recommendedSteps: "Verifică proveniența măsurătorii și urmează protocolul oficial al misiunii.",
                    status: old?.status || "NEW",
                    escalationHistory: ["Evaluare demonstrativă a flag-ului static."],
                    sourceType: "DEMO DATA"
                });
                generated++;
            });
        }
        const assessments = typeof assessmentStorage !== "undefined" ? assessmentStorage.getAssessments(this.currentAstronautId) : [];
        const latest = assessments[0];
        const symptomList = Array.isArray(latest?.symptoms?.list) ? latest.symptoms.list : [];
        const severeSymptoms = symptomList.filter((symptom) => ["Chest discomfort", "Shortness of breath"].includes(symptom));
        if (severeSymptoms.length || latest?.symptoms?.severity === "Severe") {
            const key = "self-report-severe";
            const old = priorRules.get(key);
            alerts.unshift({
                id: old?.id || `rule-${this.currentAstronautId}-${key}`,
                ruleKey: key,
                ruleGenerated: true,
                title: "Raport de simptom cu prioritate de revizuire",
                severity: "CRITICAL",
                category: "Medical Assessment",
                description: `MANUAL DATA: autoevaluarea raportează ${severeSymptoms.join(", ") || "severitate declarată severă"}. Nu este diagnostic automat.`,
                triggerParam: "Autoevaluare simptome",
                observedVal: latest.symptoms.severity || severeSymptoms.join(", "),
                baselineVal: "Necesită revizuire conform protocolului",
                timestamp: now,
                sourceModule: "Medical Assessment",
                recommendedSteps: "Contactează echipa medicală și urmează procedura oficială de urgență.",
                status: old?.status || "NEW",
                escalationHistory: ["Generat din auto-raport, necesită evaluare umană."],
                sourceType: "MANUAL DATA"
            });
            generated++;
        }
        try {
            const environmentLogs = JSON.parse(localStorage.getItem(`astra_env_manual_logs_${this.currentAstronautId}`) || "[]");
            const current = Array.isArray(environmentLogs) ? environmentLogs[0] : null;
            if (current) {
                const checks = [
                    ["environment-o2", Number(current.o2) < 19.5, "Oxigen habitat (O₂)", `${current.o2}%`, "19.5%", "Valoarea manuală este sub pragul demonstrativ de 19.5% O₂."],
                    ["environment-co2", Number(current.co2) > 1.0, "CO₂ habitat", `${current.co2}%`, "1.0%", "Valoarea manuală depășește pragul demonstrativ de 1.0% CO₂."],
                    ["environment-radiation", Number(current.radiation) > 0.5, "Rată doză radiație", `${current.radiation} µSv/h`, "0.5 µSv/h", "Valoarea manuală depășește pragul demonstrativ de 0.5 µSv/h."]
                ];
                checks.forEach(([key, triggered, title, observed, baseline, explanation]) => {
                    if (!triggered) return;
                    const old = priorRules.get(key);
                    alerts.unshift({
                        id: old?.id || `rule-${this.currentAstronautId}-${key}`,
                        ruleKey: key,
                        ruleGenerated: true,
                        title: `Revizuire necesară: ${title}`,
                        severity: "MEDIUM",
                        category: "Environment",
                        description: `MANUAL DATA: ${explanation} Pragul este doar pentru demonstrația UI, nu operațional.`,
                        triggerParam: title,
                        observedVal: observed,
                        baselineVal: baseline,
                        timestamp: current.timestamp || now,
                        sourceModule: "Environment",
                        recommendedSteps: "Verifică măsurătoarea și urmează procedura oficială a misiunii; nu interpreta această alertă ca diagnostic sau control al habitatului.",
                        status: old?.status || "NEW",
                        escalationHistory: ["Declanșată de o comparație demonstrativă."],
                        sourceType: "MANUAL DATA"
                    });
                    generated++;
                });
            }
        } catch (error) {
            console.warn("[ASTRA Alerts] Environment log unavailable", error);
        }
        this.saveAlerts(alerts);
        this.renderAll();
        return generated;
    }

    acknowledgeAlert(alertId) {
        this.updateDemoAlert(alertId, "ACKNOWLEDGED");
    }

    resolveAlert(alertId) {
        this.updateDemoAlert(alertId, "RESOLVED");
    }

    updateDemoAlert(alertId, status) {
        for (const astronaut of DEMO_DATA.astronauts || []) {
            let alerts = [];
            try { alerts = JSON.parse(localStorage.getItem(`${this.storageKeyAlerts}_${astronaut.id}`) || "[]"); } catch (_) {}
            const alert = Array.isArray(alerts) ? alerts.find(item => item.id === alertId) : null;
            if (!alert) continue;
            alert.status = status;
            if (status === "RESOLVED") alert.resolvedAt = new Date().toISOString().replace("T", " ").substring(0, 19) + " UTC";
            localStorage.setItem(`${this.storageKeyAlerts}_${astronaut.id}`, JSON.stringify(alerts));
            break;
        }
        this.renderAll();
    }

    renderAll() {
        this.renderOverview();
        this.renderActiveAlerts();
        this.renderResolvedAlerts();
    }

    renderOverview() {
        const alerts = this.getAllDemoAlerts();
        const active = alerts.filter(a => a.status !== "RESOLVED");
        const critical = active.filter(a => a.severity === "CRITICAL").length;
        const high = active.filter(a => a.severity === "HIGH").length;
        const newUnack = active.filter(a => a.status === "NEW").length;
        const resolved = alerts.filter(a => a.status === "RESOLVED").length;

        const grid = document.getElementById("overviewGrid");
        if (!grid) return;

        grid.innerHTML = `
            <div class="metric-card"><div class="metric-title">Alerte active</div><div class="metric-val">${active.length}</div><small>ne-rezolvate</small></div>
            <div class="metric-card priority-stat"><div class="metric-title">Prioritate ridicată / critică</div><div class="metric-val">${critical + high}</div><small>de revizuit cu atenție</small></div>
            <div class="metric-card pending-stat"><div class="metric-title">Neconfirmate</div><div class="metric-val">${newUnack}</div><small>așteaptă confirmarea primirii</small></div>
            <div class="metric-card resolved-stat"><div class="metric-title">Rezolvate</div><div class="metric-val">${resolved}</div><small>în istoricul local demo</small></div>
        `;
    }

    renderActiveAlerts() {
        const container = document.getElementById("activeAlertsContainer");
        const filterSev = document.getElementById("filterSeverity")?.value || "ALL";
        const filterSrc = document.getElementById("filterSource")?.value || "ALL";
        if (!container) return;

        let alerts = this.getAllDemoAlerts().filter(a => a.status !== "RESOLVED");
        const astronautId = document.getElementById("filterAstronaut")?.value || "ALL";
        if (filterSev !== "ALL") alerts = alerts.filter(a => a.severity === filterSev);
        if (filterSrc !== "ALL") alerts = alerts.filter(a => a.sourceModule === filterSrc);
        if (astronautId !== "ALL") alerts = alerts.filter(a => String(a.astronautId) === String(astronautId));

        container.innerHTML = "";
        if (alerts.length === 0) {
            container.innerHTML = `<div style="font-size: 0.85rem; color: var(--text-muted);">Nicio alertă activă.</div>`;
            return;
        }

        alerts.forEach(alt => {
            const safeSeverity = ["INFO", "LOW", "MEDIUM", "HIGH", "CRITICAL"].includes(alt.severity) ? alt.severity.toLowerCase() : "info";
            const sevClass = `severity-${safeSeverity}`;
            const badgeClass = `badge-${safeSeverity}`;
            const astronautName = alt.astronautName || DEMO_DATA.astronauts.find(astronaut => astronaut.id === alt.astronautId)?.name || "Echipaj";
            const card = document.createElement("div");
            card.className = `alert-card ${sevClass}`;
            card.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <span class="badge ${badgeClass}">${escapeHtml(alt.severity)}</span>
                        <strong style="color: var(--text-main); font-size: 0.95rem;">${escapeHtml(alt.title)}</strong>
                    </div>
                    <span style="font-size: 0.75rem; color: var(--text-muted);">${escapeHtml(astronautName)} · Sursă: ${escapeHtml(alt.sourceType || "DEMO DATA")} · ${escapeHtml(alt.sourceModule)} | ${escapeHtml(alt.timestamp)}</span>
                </div>
                <p style="font-size: 0.85rem; color: var(--text-muted);">${escapeHtml(alt.description)}</p>
                <div style="font-size: 0.8rem; background: var(--bg-primary); padding: 8px; border-radius: 4px; border: 1px solid var(--border-color);">
                    <strong>Valoare:</strong> <span style="color: var(--accent-cyan);">${escapeHtml(alt.observedVal)}</span> (Baseline: ${escapeHtml(alt.baselineVal)})<br>
                    <strong>Acțiune:</strong> ${escapeHtml(alt.recommendedSteps)}
                </div>
                <div style="display: flex; gap: 10px; margin-top: 5px;">
                    ${alt.status === 'NEW' ? `<button class="btn-action ack-btn" style="background: var(--accent-yellow); color: var(--bg-primary);">Confirmă (Ack)</button>` : ''}
                    <button class="btn-action res-btn" style="background: var(--accent-green); color: var(--bg-primary);">Rezolvat</button>
                </div>
            `;

            if (alt.status === 'NEW') {
                card.querySelector(".ack-btn").addEventListener("click", () => this.acknowledgeAlert(alt.id));
            }
            card.querySelector(".res-btn").addEventListener("click", () => this.resolveAlert(alt.id));
            container.appendChild(card);
        });
    }

    renderResolvedAlerts() {
        const container = document.getElementById("resolvedAlertsContainer");
        if (!container) return;

        const astronautId = document.getElementById("filterAstronaut")?.value || "ALL";
        const resolved = this.getAllDemoAlerts().filter(a => a.status === "RESOLVED" && (astronautId === "ALL" || String(a.astronautId) === String(astronautId)));
        container.innerHTML = "";
        if (resolved.length === 0) {
            container.innerHTML = `<div style="font-size: 0.85rem; color: var(--text-muted);">Nicio alertă rezolvată.</div>`;
            return;
        }

        resolved.forEach(alt => {
            const div = document.createElement("div");
            div.className = "alert-card";
            div.style.borderLeft = "4px solid var(--accent-green)";
            div.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <strong style="color: var(--text-main); font-size: 0.9rem;">${escapeHtml(alt.title)}</strong>
                    <span style="font-size: 0.75rem; color: var(--accent-green);">Rezolvat: ${escapeHtml(alt.resolvedAt)}</span>
                </div>
                <div style="font-size: 0.8rem; color: var(--text-muted);">Sursă: ${escapeHtml(alt.sourceType || "DEMO DATA")} · ${escapeHtml(alt.sourceModule)}</div>
            `;
            container.appendChild(div);
        });
    }
}

document.addEventListener("DOMContentLoaded", () => {
    window.smartAlertsManager = new SmartAlertsManager();
});
