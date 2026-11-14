class MedicalProfilesPage {
    constructor() { this.portal = new MedicalPortalData(); this.crew = []; this.alerts = []; this.person = null; this.history = []; this.timeline = []; this.exerciseSessions = []; this.chart = null; this.bind(); this.load(); }
    bind() {
        document.getElementById("profileAstronautSelect").addEventListener("change", event => this.selectPerson(event.target.value));
        document.getElementById("profileMetricSelect").addEventListener("change", () => this.renderChart());
        document.getElementById("profileRangeSelect").addEventListener("change", () => this.loadPersonData());
    }
    async load() {
        try {
            const data = await this.portal.loadCrewData(); this.crew = data.crew; this.alerts = data.alerts;
            const select = document.getElementById("profileAstronautSelect");
            select.innerHTML = this.crew.map(person => `<option value="${this.portal.escape(person.astronautId || person.id)}">${this.portal.escape(person.fullName || person.name)} · ${this.portal.escape(person.astronautId || person.id)}</option>`).join("");
            document.getElementById("profileSource").textContent = data.source;
            if (!this.crew.length) throw new Error("No authorized crew member was returned by the backend.");
            const requested = new URLSearchParams(window.location.search).get("id");
            const selected = this.crew.find(person => String(person.astronautId || person.id) === String(requested)) || this.crew[0];
            select.value = String(selected.astronautId || selected.id);
            await this.selectPerson(select.value);
        } catch (error) { this.setStatus(error.message, true); }
    }
    setStatus(message, error = false) { const status = document.getElementById("profileStatus"); status.textContent = message; status.className = `medical-notice${error ? " warning" : ""}`; }
    async selectPerson(id) {
        this.person = this.crew.find(person => String(person.astronautId || person.id) === String(id));
        if (!this.person) return;
        const params = new URLSearchParams(window.location.search); params.set("id", id); window.history.replaceState({}, "", `${window.location.pathname}?${params}`);
        document.getElementById("profileMessageLink").href = `messages.html?astronautId=${encodeURIComponent(id)}`;
        this.renderOverview(); this.setStatus("Loading measurements and timeline from authorized endpoints…");
        await this.loadPersonData();
    }
    renderOverview() {
        const person = this.person, name = person.fullName || person.name || `Astronaut ${person.astronautId}`;
        const status = this.portal.status(person, this.alerts);
        document.getElementById("profileName").textContent = name;
        document.getElementById("profileIdentity").textContent = `Astronaut ID ${person.astronautId} · ${person.missionName || "Mission not available"} · ${person.nationality || "Nationality not available"}`;
        document.getElementById("profileStatusBadge").innerHTML = `<span class="medical-status ${status.code}" title="${this.portal.escape(status.reason)}">${status.code} · ${this.portal.escape(status.label)}</span>`;
        document.getElementById("profileOverview").innerHTML = `<div class="medical-stat"><small>Last evaluation</small><strong style="font-size:1rem">${this.portal.date(person.latestCheckInAt)}</strong><div class="stat-sub">${this.portal.escape(person.latestCheckInType || "No check-in type")}</div></div><div class="medical-stat"><small>Last crew activity</small><strong style="font-size:1rem">${this.portal.date(person.lastActivityAt)}</strong></div><div class="medical-stat"><small>Open medical alerts</small><strong>${this.portal.activeAlerts(this.alerts).filter(alert => String(alert.astronautId) === String(person.astronautId)).length}${this.portal.isApi ? "" : " · DEMO"}</strong></div><div class="medical-stat"><small>Data source</small><strong>${this.portal.isApi ? "BACKEND" : "DEMO / SIMULATED"}</strong><div class="stat-sub">Synthetic examples are not real patient records</div></div>`;
        const latest = this.portal.latestMetrics(person.metrics);
        const card = (label, type) => { const metric = latest.get(type); const source = metric?.source === "SIMULATED" ? "DEMO · SIMULATED" : metric?.source; return `<div class="medical-stat"><small>${label}</small><strong>${metric ? this.portal.value(metric.value, metric.unit) : "Not available"}</strong><div class="stat-sub">${metric ? `${this.portal.date(metric.measuredAt)} · ${this.portal.escape(source || "Backend source unavailable")}` : "No corresponding backend measurement"}</div></div>`; };
        let pressure = "Not available", pressureInfo = "No complete paired measurement";
        const systolic = latest.get("BLOOD_PRESSURE_SYSTOLIC"), diastolic = latest.get("BLOOD_PRESSURE_DIASTOLIC");
        if (systolic && diastolic) { pressure = `${systolic.value}/${diastolic.value} ${systolic.unit || diastolic.unit || "mmHg"}`; pressureInfo = this.portal.date(systolic.measuredAt > diastolic.measuredAt ? systolic.measuredAt : diastolic.measuredAt); }
        document.getElementById("profileQuickMetrics").innerHTML = [card("Heart rate", "HEART_RATE"), `<div class="medical-stat"><small>Blood pressure</small><strong>${this.portal.escape(pressure)}</strong><div class="stat-sub">${this.portal.escape(pressureInfo)} · ${this.portal.escape(systolic?.source === "SIMULATED" || diastolic?.source === "SIMULATED" ? "DEMO / SIMULATED" : "Recorded source")}</div></div>`, card("Blood oxygen · SpO₂", "SPO2"), card("Sleep duration", "SLEEP_DURATION"), card("Recovery score", "RECOVERY_SCORE")].join("");
        document.getElementById("profileMetrics").innerHTML = [card("Heart rate", "HEART_RATE"), card("Resting heart rate", "RESTING_HEART_RATE"), card("SpO₂", "SPO2"), card("Cardiovascular status · score", "CARDIOVASCULAR_STATUS"), `<div class="medical-stat"><small>Blood pressure</small><strong>${this.portal.escape(pressure)}</strong><div class="stat-sub">${this.portal.escape(pressureInfo)} · ${this.portal.escape(systolic?.source === "SIMULATED" || diastolic?.source === "SIMULATED" ? "DEMO / SIMULATED" : "Backend")}</div></div>`, card("Temperature", "BODY_TEMPERATURE"), card("Glucose", "BLOOD_GLUCOSE"), card("Weight", "BODY_WEIGHT"), card("BMI", "BMI"), card("Bone density", "BONE_DENSITY"), card("Muscle mass", "MUSCLE_MASS"), card("Sleep duration", "SLEEP_DURATION"), card("Sleep quality", "SLEEP_QUALITY"), card("Sleep interruptions", "SLEEP_INTERRUPTION_COUNT"), card("Recovery score", "RECOVERY_SCORE"), card("Stress", "STRESS_LEVEL"), card("Mood", "MOOD_LEVEL"), card("Anxiety / strain", "ANXIETY_LEVEL"), card("Fatigue", "FATIGUE_LEVEL"), card("Wellbeing", "WELLBEING_LEVEL"), card("Exercise duration", "EXERCISE_DURATION"), card("Exercise intensity", "EXERCISE_INTENSITY"), card("Post-exercise recovery", "POST_EXERCISE_RECOVERY"), card("Water intake", "WATER_INTAKE"), card("Calorie intake", "CALORIE_INTAKE"), card("Nutrition score", "NUTRITION_SCORE"), card("Hydration status", "HYDRATION_STATUS"), card("Radiation exposure", "RADIATION_EXPOSURE"), card("Cabin oxygen", "OXYGEN_CONCENTRATION"), card("Cabin CO₂", "CO2_CONCENTRATION"), card("Cabin temperature", "ENVIRONMENT_TEMPERATURE"), card("Humidity", "HUMIDITY"), card("Cabin pressure", "CABIN_PRESSURE"), card("Suit pressure", "SUIT_PRESSURE")].join("");
    }
    async loadPersonData() {
        if (!this.person) return;
        if (!this.portal.isApi) {
            const days = Number(document.getElementById("profileRangeSelect").value) || 90;
            const cutoff = Date.now() - days * 86400000;
            this.history = (this.person.metrics || []).filter(metric => Date.parse(metric.measuredAt) >= cutoff);
            this.timeline = (this.portal.demoTimeline?.[this.person.astronautId] || []).filter(item => Date.parse(item.timestamp) >= cutoff);
            this.exerciseSessions = (this.portal.demoExercise?.[this.person.astronautId] || []).filter(item => Date.parse(item.startedAt) >= cutoff);
            this.renderChart(); this.renderAlertsAndTimeline();
            this.setStatus(`DEMO / SIMULATED · ${this.history.length} synthetic measurements, ${this.timeline.length} check-ins and ${this.exerciseSessions.length} exercise sessions in the selected period. No real patient records are shown.`);
            return;
        }
        const days = Number(document.getElementById("profileRangeSelect").value) || 90, to = this.portal.getLocalDate(), from = this.portal.getLocalDate(days - 1), id = this.person.astronautId;
        const [history, timeline, exercise] = await Promise.allSettled([window.apiService.getHealthTrends(id, {from, to}), this.portal.loadTimeline(id, days, 100), window.apiService.getExerciseSessions(id)]);
        if (history.status === "fulfilled") { this.history = history.value?.history || []; this.setStatus(`${this.history.length} backend measurement records loaded · selected period ${from} to ${to}.`); }
        else { this.history = []; this.setStatus(`Metric history unavailable: ${history.reason.message}`, true); }
        this.timeline = timeline.status === "fulfilled" ? timeline.value : [];
        this.exerciseSessions = exercise.status === "fulfilled" ? exercise.value.filter(item => Date.parse(item.startedAt) >= Date.parse(`${from}T00:00:00Z`)) : [];
        this.renderChart(); this.renderAlertsAndTimeline();
    }
    renderChart() {
        if (this.chart) { this.chart.destroy(); this.chart = null; }
        const types = [...new Set(this.history.map(metric => metric.metricType))], select = document.getElementById("profileMetricSelect"), previous = select.value;
        select.innerHTML = types.map(type => `<option value="${this.portal.escape(type)}">${this.portal.escape(type.replaceAll("_", " "))}</option>`).join("");
        if (types.includes(previous)) select.value = previous;
        const selected = select.value, records = this.history.filter(metric => metric.metricType === selected).sort((a,b) => Date.parse(a.measuredAt) - Date.parse(b.measuredAt));
        const note = document.getElementById("profileChartMessage");
        if (!records.length) { note.textContent = this.portal.isApi ? "No measurements in this period." : "DEMO · no calendar-timestamped history is available for charting."; return; }
        note.textContent = `${records.length} recorded points · ${records[0].unit || "unit not available"} · source ${[...new Set(records.map(record => record.source).filter(Boolean))].join(", ") || "not available"}.`;
        if (typeof Chart === "undefined") { note.textContent += " Chart.js is unavailable."; return; }
        this.chart = new Chart(document.getElementById("profileHistoryChart"), {type:"line",data:{labels:records.map(record=>record.measuredAt),datasets:[{label:`${selected} · ${records[0].unit || ""}`,data:records.map(record=>Number(record.value)),borderColor:"#00f0ff",backgroundColor:"rgba(0,240,255,.10)",pointRadius:2,tension:.18,fill:true}]},options:{responsive:true,maintainAspectRatio:false,interaction:{mode:"nearest",intersect:true},plugins:{legend:{labels:{color:"#e2e8f0"}},tooltip:{callbacks:{title:items=>items[0]?.label?new Date(items[0].label).toLocaleString("ro-RO"):""}}},scales:{x:{ticks:{color:"#8892b0",maxTicksLimit:9,callback:(value,index,ticks)=>new Date(records[index]?.measuredAt).toLocaleDateString("ro-RO")},grid:{color:"#233554"}},y:{title:{display:true,text:records[0].unit||"Value",color:"#8892b0"},ticks:{color:"#8892b0"},grid:{color:"#233554"}}}}});
    }
    renderAlertsAndTimeline() {
        const profileAlerts = this.alerts.filter(alert => String(alert.astronautId) === String(this.person.astronautId)).sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt));
        const alertsNode = document.getElementById("profileAlerts");
        alertsNode.innerHTML = profileAlerts.length ? profileAlerts.map(alert=>`<article class="medical-event ${["HIGH","CRITICAL"].includes(alert.severity)?"priority":""}"><strong>${alert.source === "SIMULATED" ? "DEMO · " : ""}${this.portal.escape(alert.severity)} · ${this.portal.escape(alert.title)}</strong><p>${this.portal.escape(alert.type)} · ${this.portal.escape(alert.status)} · ${this.portal.date(alert.createdAt)} · ${this.portal.escape(alert.source === "SIMULATED" ? "SIMULATED" : "BACKEND")}</p><p>${this.portal.escape(alert.description)}</p></article>`).join("") : `<div class="medical-state">No alert records for the selected astronaut in this data source.</div>`;
        const timelineNode = document.getElementById("profileTimeline");
        timelineNode.innerHTML = this.timeline.length ? this.timeline.slice(0,18).map(item=>{const values=(item.metrics||[]).map(metric=>`${metric.metricType}: ${metric.value} ${metric.unit}`).join(" · ");const alert=item.alert?`${item.alert.title||item.alert.type} · ${item.alert.status||""}: ${item.alert.description||""}`:"";return `<article class="medical-event"><strong>${this.portal.escape(item.checkInType ? `${item.checkInType} check-in` : item.eventType||"Medical activity")}</strong><p>${this.portal.date(item.timestamp)} · ${this.portal.escape(values||alert||"No additional values submitted")}</p>${item.reportedSymptoms ? `<p>Reported: ${this.portal.escape(item.reportedSymptoms)}${item.symptomSeverity ? ` · ${this.portal.escape(item.symptomSeverity)}` : ""}</p>` : ""}${item.observations ? `<p>${this.portal.escape(item.observations)}</p>` : ""}</article>`;}).join("") : `<div class="medical-state">No timeline events returned for the selected period.</div>`;
        const assessments = this.timeline.filter(item => item.checkInType || item.symptomSeverity || item.reportedSymptoms || item.observations);
        document.getElementById("profileAssessments").innerHTML = assessments.length ? assessments.map(item => `<article class="medical-event"><strong>${this.portal.escape(item.checkInType || item.eventType || "Assessment")}${item.symptomSeverity ? ` · ${this.portal.escape(item.symptomSeverity)}` : ""}</strong><p>${this.portal.date(item.timestamp)}${item.reportedSymptoms ? ` · Symptoms: ${this.portal.escape(item.reportedSymptoms)}` : ""}</p>${item.observations ? `<p>${this.portal.escape(item.observations)}</p>` : ""}<p>${this.portal.escape((item.metrics || []).map(metric => `${metric.metricType}: ${metric.value} ${metric.unit}`).join(" · ") || "No metric values submitted")}</p></article>`).join("") : `<div class="medical-state">No submitted symptom or observation details were returned.</div>`;
        const sessions = this.exerciseSessions || [];
        document.getElementById("profileExerciseSessions").innerHTML = sessions.length ? sessions.map(item => `<article class="medical-event"><strong>${this.portal.escape(item.exerciseType)} · ${this.portal.value(item.durationMinutes, "min")}</strong><p>${this.portal.date(item.startedAt)} · intensity ${this.portal.escape(item.intensity)}/5${item.recoveryScore == null ? "" : ` · recovery ${this.portal.escape(item.recoveryScore)}%`} · ${this.portal.escape(item.source === "SIMULATED" ? "DEMO / SIMULATED" : item.source)}</p>${item.notes ? `<p>${this.portal.escape(item.notes)}</p>` : ""}</article>`).join("") : `<div class="medical-state">No exercise sessions were returned for the selected period.</div>`;
    }
}
document.addEventListener("DOMContentLoaded",()=>{window.medicalProfilesPage=new MedicalProfilesPage();});
