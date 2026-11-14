class MedicalProfilesPage {
    constructor() { this.portal = new MedicalPortalData(); this.crew = []; this.alerts = []; this.person = null; this.history = []; this.timeline = []; this.exerciseSessions = []; this.chart = null; this.bind(); this.load(); }
    bind() {
        document.getElementById("profileAstronautSelect").addEventListener("change", event => this.selectPerson(event.target.value));
        document.getElementById("profileMetricSelect").addEventListener("change", () => this.renderChart());
        document.getElementById("profileRangeSelect").addEventListener("change", () => this.loadPersonData());
        document.getElementById("profileCompareMode").addEventListener("change", event => { document.getElementById("profileComparePicker").hidden = !event.target.checked; this.renderChart(); });
        document.getElementById("profileCompareOptions").addEventListener("change", event => {
            if (!event.target.matches("input[type=checkbox]")) return;
            const selected = [...document.querySelectorAll("#profileCompareOptions input:checked")];
            if (selected.length > 4) { event.target.checked = false; return; }
            this.updateCompareCount(); this.renderChart();
        });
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
        this.groupProfileMetrics();
    }
    groupProfileMetrics() {
        const container = document.getElementById("profileMetrics"), groups = new Map();
        [...container.children].forEach(card => {
            const label = card.querySelector("small")?.textContent || "Other measurements";
            let group = "Other measurements";
            if (/heart rate|sp[o₂2]|blood pressure|^temperature$|glucose|cardiovascular/i.test(label)) group = "Vital signs";
            else if (/weight|bmi|bone density|muscle mass/i.test(label)) group = "Body composition";
            else if (/post-exercise recovery|exercise|activity/i.test(label)) group = "Exercise";
            else if (/sleep|recovery|fatigue/i.test(label)) group = "Sleep & recovery";
            else if (/stress|mood|anxiety|wellbeing/i.test(label)) group = "Wellbeing";
            else if (/water|calorie|nutrition|hydration/i.test(label)) group = "Nutrition & hydration";
            else if (/radiation|cabin|humidity|pressure/i.test(label)) group = "Habitat environment";
            if (!groups.has(group)) groups.set(group, []);
            groups.get(group).push(card);
        });
        container.replaceChildren(...[...groups].map(([name, cards]) => {
            const section = document.createElement("section"); section.className = "profile-metric-group";
            section.innerHTML = `<h4>${this.portal.escape(name)}<span>${cards.length} measurements</span></h4>`;
            const grid = document.createElement("div"); grid.className = "medical-grid medical-profile-grid"; grid.append(...cards); section.appendChild(grid); return section;
        }));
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
    metricLabel(type) {
        const labels = {HEART_RATE:"Heart rate",RESTING_HEART_RATE:"Resting heart rate",SPO2:"Blood oxygen · SpO₂",CARDIOVASCULAR_STATUS:"Cardiovascular status",BLOOD_PRESSURE_SYSTOLIC:"Blood pressure · systolic",BLOOD_PRESSURE_DIASTOLIC:"Blood pressure · diastolic",BODY_TEMPERATURE:"Body temperature",BLOOD_GLUCOSE:"Blood glucose",BODY_WEIGHT:"Body weight",BMI:"BMI",BONE_DENSITY:"Bone density",MUSCLE_MASS:"Muscle mass",SLEEP_DURATION:"Sleep duration",SLEEP_QUALITY:"Sleep quality",SLEEP_INTERRUPTION_COUNT:"Sleep interruptions",SLEEP_SCHEDULE_DEVIATION:"Sleep schedule deviation",RECOVERY_SCORE:"Recovery score",FATIGUE_LEVEL:"Fatigue",POST_EXERCISE_RECOVERY:"Post-exercise recovery",STRESS_LEVEL:"Stress",ANXIETY_LEVEL:"Anxiety / strain",MOOD_LEVEL:"Mood",WELLBEING_LEVEL:"Wellbeing",EXERCISE_DURATION:"Exercise duration",EXERCISE_INTENSITY:"Exercise intensity",PHYSICAL_ACTIVITY_LEVEL:"Physical activity level",WATER_INTAKE:"Water intake",CALORIE_INTAKE:"Calorie intake",NUTRITION_SCORE:"Nutrition score",HYDRATION_STATUS:"Hydration status",RADIATION_EXPOSURE:"Radiation exposure",OXYGEN_CONCENTRATION:"Cabin oxygen",CO2_CONCENTRATION:"Cabin CO₂",ENVIRONMENT_TEMPERATURE:"Cabin temperature",HUMIDITY:"Humidity",CABIN_PRESSURE:"Cabin pressure",SUIT_PRESSURE:"Suit pressure"};
        return labels[type] || type.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, char => char.toUpperCase());
    }
    metricCategory(type) {
        if (/^(HEART|RESTING_HEART|SPO2|CARDIOVASCULAR|BLOOD_PRESSURE|BODY_TEMPERATURE|BLOOD_GLUCOSE)/.test(type)) return "Vital signs";
        if (/^(BODY_WEIGHT|BMI|BONE_DENSITY|MUSCLE_MASS)/.test(type)) return "Body composition";
        if (/^(SLEEP|RECOVERY|FATIGUE|POST_EXERCISE)/.test(type)) return "Sleep & recovery";
        if (/^(STRESS|ANXIETY|MOOD|WELLBEING)/.test(type)) return "Wellbeing";
        if (/^(EXERCISE|PHYSICAL_ACTIVITY)/.test(type)) return "Exercise";
        if (/^(WATER|CALORIE|NUTRITION|HYDRATION)/.test(type)) return "Nutrition & hydration";
        if (/^(RADIATION|OXYGEN|CO2|ENVIRONMENT|HUMIDITY|CABIN|SUIT)/.test(type)) return "Habitat environment";
        return "Other measurements";
    }
    updateCompareCount() {
        const checked = document.querySelectorAll("#profileCompareOptions input:checked").length;
        document.getElementById("profileCompareCount").textContent = `${checked} / 4 selected`;
        document.querySelectorAll("#profileCompareOptions input:not(:checked)").forEach(input => { input.disabled = checked >= 4; });
    }
    renderChart() {
        if (this.chart) { this.chart.destroy(); this.chart = null; }
        const groups = new Map(), types = [...new Set(this.history.map(metric => metric.metricType))], select = document.getElementById("profileMetricSelect"), previous = select.value;
        types.forEach(type => { const category = this.metricCategory(type); if (!groups.has(category)) groups.set(category, []); groups.get(category).push(type); });
        select.innerHTML = [...groups].map(([category, items]) => `<optgroup label="${this.portal.escape(category)}">${items.sort((a,b) => this.metricLabel(a).localeCompare(this.metricLabel(b))).map(type => `<option value="${this.portal.escape(type)}">${this.portal.escape(this.metricLabel(type))}</option>`).join("")}</optgroup>`).join("");
        if (types.includes(previous)) select.value = previous;
        const selected = select.value, compareNode = document.getElementById("profileCompareOptions"), priorChecked = new Set([...compareNode.querySelectorAll("input:checked")].map(input => input.value));
        compareNode.innerHTML = [...groups].map(([category, items]) => `<fieldset><legend>${this.portal.escape(category)}</legend>${items.sort((a,b) => this.metricLabel(a).localeCompare(this.metricLabel(b))).map(type => `<label><input type="checkbox" value="${this.portal.escape(type)}"${priorChecked.has(type) ? " checked" : ""}><span>${this.portal.escape(this.metricLabel(type))}</span></label>`).join("")}</fieldset>`).join("");
        if (document.getElementById("profileCompareMode").checked && !compareNode.querySelector("input:checked") && selected) { const primary = [...compareNode.querySelectorAll("input")].find(input => input.value === selected); if (primary) primary.checked = true; }
        this.updateCompareCount();
        const note = document.getElementById("profileChartMessage"), compareMode = document.getElementById("profileCompareMode").checked;
        if (compareMode) {
            const selectedTypes = [...compareNode.querySelectorAll("input:checked")].map(input => input.value);
            const palette = ["#00f0ff", "#a78bfa", "#34d399", "#fbbf24"];
            const series = selectedTypes.map(type => {
                const grouped = new Map();
                this.history.filter(metric => metric.metricType === type && Number.isFinite(Number(metric.value)) && metric.measuredAt).forEach(metric => {
                    const day = new Date(metric.measuredAt).toISOString().slice(0,10); if (!grouped.has(day)) grouped.set(day, []); grouped.get(day).push(Number(metric.value));
                });
                const daily = [...grouped].map(([day, values]) => ({day,value:values.reduce((sum,value)=>sum+value,0)/values.length})).sort((a,b)=>a.day.localeCompare(b.day));
                const baselineValues = daily.slice(0,7).map(point=>point.value), baseline = baselineValues.reduce((sum,value)=>sum+value,0)/baselineValues.length;
                return {type,daily,baseline};
            }).filter(item => item.daily.length && Number.isFinite(item.baseline) && item.baseline !== 0);
            if (!series.length) { note.textContent = "Select one or more metrics with dated values to compare."; return; }
            const days = [...new Set(series.flatMap(item=>item.daily.map(point=>point.day)))].sort();
            const datasets = series.map((item,index) => { const values = new Map(item.daily.map(point=>[point.day,point.value])); return {label:`${this.metricLabel(item.type)} · index`,data:days.map(day=>values.has(day)?values.get(day)/item.baseline*100:null),borderColor:palette[index%palette.length],backgroundColor:palette[index%palette.length],pointRadius:2,tension:.24,spanGaps:false}; });
            note.textContent = `${series.map(item=>`${this.metricLabel(item.type)} · ${item.daily.length} daily points`).join(" | ")} · Each line is indexed to its own first-week average (100). Different units can be compared as relative change; this is not evidence of causation.`;
            if (typeof Chart === "undefined") { note.textContent += " Chart.js is unavailable."; return; }
            this.chart = new Chart(document.getElementById("profileHistoryChart"), {type:"line",data:{labels:days,datasets},options:{responsive:true,maintainAspectRatio:false,interaction:{mode:"index",intersect:false},plugins:{legend:{labels:{color:"#e2e8f0",usePointStyle:true}},tooltip:{callbacks:{title:items=>items[0]?.label?new Date(`${items[0].label}T12:00:00`).toLocaleDateString("ro-RO"):"",label:item=>`${item.dataset.label}: ${item.formattedValue} (first week = 100)`}}},scales:{x:{ticks:{color:"#8892b0",maxTicksLimit:10},grid:{color:"#233554"}},y:{title:{display:true,text:"Relative index · first week = 100",color:"#8892b0"},ticks:{color:"#8892b0"},grid:{color:"#233554"}}}}});
            return;
        }
        const records = this.history.filter(metric => metric.metricType === selected).sort((a,b) => Date.parse(a.measuredAt) - Date.parse(b.measuredAt));
        if (!records.length) { note.textContent = this.portal.isApi ? "No measurements in this period." : "DEMO · no calendar-timestamped history is available for charting."; return; }
        note.textContent = `${records.length} recorded points · ${records[0].unit || "unit not available"} · source ${[...new Set(records.map(record => record.source).filter(Boolean))].join(", ") || "not available"}.`;
        if (typeof Chart === "undefined") { note.textContent += " Chart.js is unavailable."; return; }
        this.chart = new Chart(document.getElementById("profileHistoryChart"), {type:"line",data:{labels:records.map(record=>record.measuredAt),datasets:[{label:`${this.metricLabel(selected)} · ${records[0].unit || ""}`,data:records.map(record=>Number(record.value)),borderColor:"#00f0ff",backgroundColor:"rgba(0,240,255,.10)",pointRadius:2,tension:.3,fill:true}]},options:{responsive:true,maintainAspectRatio:false,interaction:{mode:"nearest",intersect:false},plugins:{legend:{labels:{color:"#e2e8f0"}},tooltip:{callbacks:{title:items=>items[0]?.label?new Date(items[0].label).toLocaleString("ro-RO"):""}}},scales:{x:{ticks:{color:"#8892b0",maxTicksLimit:9,callback:(value,index)=>new Date(records[index]?.measuredAt).toLocaleDateString("ro-RO")},grid:{color:"#233554"}},y:{title:{display:true,text:records[0].unit||"Value",color:"#8892b0"},ticks:{color:"#8892b0"},grid:{color:"#233554"}}}}});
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
