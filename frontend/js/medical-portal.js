class MedicalPortalData {
    constructor() {
        this.isApi = Boolean(window.apiService?.isApiMode);
        this.loadedAt = new Date();
    }

    escape(value) { return typeof escapeHtml === "function" ? escapeHtml(value) : String(value ?? ""); }
    date(value) { return value ? new Date(value).toLocaleString("ro-RO", {dateStyle: "medium", timeStyle: "short"}) : "Not available"; }
    value(value, unit = "") { return value === null || value === undefined || value === "" ? "Not available" : `${this.escape(value)}${unit ? ` ${this.escape(unit)}` : ""}`; }
    getLocalDate(daysAgo = 0) { const date = new Date(); date.setUTCDate(date.getUTCDate() - daysAgo); return date.toISOString().slice(0, 10); }

    async loadCrewData() {
        if (!this.isApi) return this.loadDemoCrewData();
        const [monitoring, alerts] = await Promise.all([window.apiService.getDoctorMonitoring(), window.apiService.getDoctorAlerts()]);
        const crew = Array.isArray(monitoring?.astronauts) ? monitoring.astronauts : [];
        const metricResults = await Promise.allSettled(crew.map(person => window.apiService.getHealthSummary(person.astronautId)));
        crew.forEach((person, index) => {
            const result = metricResults[index];
            person.metrics = result.status === "fulfilled"
                ? [...(result.value?.history || []), ...(result.value?.latest || [])]
                : [];
            if (!person.metrics.length && person.latestMeasurement) person.metrics = [person.latestMeasurement];
            person.metricLoadError = result.status === "rejected" ? result.reason?.message : "";
        });
        const hasSimulated = crew.some(person => person.metrics.some(metric => metric.source === "SIMULATED"));
        const hasReal = crew.some(person => person.metrics.some(metric => metric.source !== "SIMULATED"));
        return {crew, alerts: Array.isArray(alerts) ? alerts : [], monitoring, source: hasSimulated && hasReal ? "BACKEND · MIXED" : hasSimulated ? "BACKEND · DEMO DATA" : "BACKEND · REAL DATA"};
    }

    loadDemoCrewData() {
        const now = new Date();
        const crew = [];
        const alerts = [];
        const timeline = {};
        const exercise = {};
        const round = value => Math.round(value * 10) / 10;
        (DEMO_DATA.astronauts || []).forEach((person, astronautIndex) => {
            const metrics = [];
            const vitals = DEMO_DATA.vitals?.[person.id] || {};
            const baselinePulse = Number(vitals.heartRate?.value) || 72;
            const bp = String(vitals.bloodPressure?.value || "118/76").match(/(\d+)\/(\d+)/);
            for (let daysAgo = 89; daysAgo >= 0; daysAgo--) {
                const day = new Date(now);
                day.setDate(day.getDate() - daysAgo);
                day.setHours(7, 30, 0, 0);
                const wave = Math.sin((daysAgo + 1) * .47 + astronautIndex * 1.8);
                const tired = daysAgo < 3 && astronautIndex === 0;
                const add = (metricType, value, unit) => metrics.push({metricType, value:round(value), unit, measuredAt:day.toISOString(), source:"SIMULATED"});
                add("HEART_RATE", baselinePulse + wave * 4, "bpm");
                add("RESTING_HEART_RATE", Math.max(52, baselinePulse - 14 + wave * 2), "bpm");
                add("SPO2", (Number(vitals.spo2?.value) || 98) + wave * .4, "%");
                add("CARDIOVASCULAR_STATUS", 4.1 + wave * .15, "score_1_5");
                add("BLOOD_PRESSURE_SYSTOLIC", (Number(bp?.[1]) || 118) + wave * 3, "mmHg");
                add("BLOOD_PRESSURE_DIASTOLIC", (Number(bp?.[2]) || 76) + wave * 2, "mmHg");
                add("BODY_TEMPERATURE", (Number(vitals.temperature?.value) || 36.7) + wave * .12, "°C");
                add("BLOOD_GLUCOSE", 91 + wave * 7, "mg/dL");
                add("BODY_WEIGHT", 72 + astronautIndex * 3 + wave * .25, "kg");
                add("BMI", 22.1 + astronautIndex * .5 + wave * .1, "kg/m²");
                const storedBoneDensity = Number(vitals.boneDensity?.value);
                const boneDensityBase = Number.isFinite(storedBoneDensity) && storedBoneDensity > 10 ? 1.08 : storedBoneDensity || 1.08;
                add("BONE_DENSITY", boneDensityBase - (89 - daysAgo) * .0003 + wave * .002, "g/cm²");
                add("MUSCLE_MASS", 30 + astronautIndex + wave * .3, "kg");
                add("SLEEP_DURATION", tired ? 5.4 + daysAgo * .15 : 7.1 + wave * .35, "h");
                add("SLEEP_QUALITY", tired ? 2.4 : 3.7 + wave * .25, "score_1_5");
                add("SLEEP_INTERRUPTION_COUNT", tired ? 3 : 1 + Math.round(Math.abs(wave)), "count");
                add("SLEEP_SCHEDULE_DEVIATION", 22 + Math.abs(wave) * 18, "min");
                add("RECOVERY_SCORE", tired ? 67 : 84 + wave * 5, "%");
                add("FATIGUE_LEVEL", tired ? 3.8 : 2 + Math.abs(wave) * .7, "score_1_5");
                add("STRESS_LEVEL", 2 + Math.abs(wave) * .8, "score_1_5");
                add("ANXIETY_LEVEL", 1.7 + Math.abs(wave) * .35, "score_1_5");
                add("MOOD_LEVEL", 3.5 + wave * .3, "score_1_5");
                add("WELLBEING_LEVEL", 3.7 + wave * .2, "score_1_5");
                add("PHYSICAL_ACTIVITY_LEVEL", 3.4 + wave * .3, "score_1_5");
                if (daysAgo % 2 === 0) {
                    add("EXERCISE_DURATION", 42 + (daysAgo % 5) * 4, "min");
                    add("EXERCISE_INTENSITY", 3 + (daysAgo % 2), "score_1_5");
                    add("POST_EXERCISE_RECOVERY", 82 - (daysAgo % 4) * 3, "%");
                }
                add("WATER_INTAKE", 2200 + wave * 180, "mL");
                add("CALORIE_INTAKE", 2350 + wave * 100, "kcal");
                add("NUTRITION_SCORE", 82 + wave * 5, "%");
                add("HYDRATION_STATUS", 86 + wave * 4, "%");
                add("RADIATION_EXPOSURE", .18 + Math.abs(wave) * .08, "mSv");
                add("OXYGEN_CONCENTRATION", 20.9 + wave * .04, "%");
                add("CO2_CONCENTRATION", 820 + wave * 60, "ppm");
                add("ENVIRONMENT_TEMPERATURE", 22 + wave * .4, "°C");
                add("HUMIDITY", 44 + wave * 3, "%");
                add("CABIN_PRESSURE", 101.2 + wave * .25, "kPa");
                add("SUIT_PRESSURE", 29.6 + wave * .15, "kPa");
            }
            const latestAt = metrics[metrics.length - 1]?.measuredAt;
            const alertType = astronautIndex === 0 ? "SLEEP_DEFICIT" : astronautIndex === 1 ? "ELEVATED_HEART_RATE" : "HIGH_FATIGUE";
            const alertTitle = astronautIndex === 0 ? "DEMO · Short sleep trend to review" : astronautIndex === 1 ? "DEMO · Pulse variation to review" : "DEMO · Recovery observation";
            const alert = {id:`demo-${person.id}-alert-1`, astronautId:person.id, astronautName:person.name, type:alertType, metricType:alertType === "SLEEP_DEFICIT" ? "SLEEP_DURATION" : alertType === "ELEVATED_HEART_RATE" ? "HEART_RATE" : "RECOVERY_SCORE", metricValue:alertType === "SLEEP_DEFICIT" ? 5.8 : alertType === "ELEVATED_HEART_RATE" ? baselinePulse : 72, metricUnit:alertType === "SLEEP_DEFICIT" ? "h" : "bpm", severity:"MEDIUM", title:alertTitle, description:"Exemplu fictiv pentru demonstrație. Verifică măsurătorile-sursă și contextul înainte de orice decizie.", status:"ACTIVE", source:"SIMULATED", createdAt:latestAt};
            alerts.push(alert);
            crew.push({astronautId:person.id,fullName:person.name,missionName:person.mission,nationality:"DEMO",metrics,latestMeasurement:metrics.at(-1),latestCheckInAt:latestAt,latestCheckInType:"EVENING",lastActivityAt:latestAt,activeAlertCount:1,acknowledgedAlertCount:0,metricSummaries:[],demoStatus:astronautIndex===2?null:"MEDIUM"});
            const events=[];
            for(let daysAgo=29;daysAgo>=0;daysAgo--) for(const [type,hour] of [["MORNING",7],["AFTERNOON",14],["EVENING",20]]) {
                const time=new Date(now); time.setDate(time.getDate()-daysAgo); time.setHours(hour,0,0,0);
                events.push({eventType:`${type}_CHECK_IN`,checkInType:type,timestamp:time.toISOString(),symptomSeverity:daysAgo<3&&astronautIndex===0?"Mild":"None",reportedSymptoms:daysAgo<3&&astronautIndex===0?"Restless sleep":"",observations:"DEMO / SIMULATED · check-in fictiv pentru demonstrarea jurnalului." ,metrics:[]});
            }
            timeline[person.id]=events.reverse();
            exercise[person.id]=Array.from({length:18},(_,index)=>{const started=new Date(now);started.setDate(started.getDate()-index*4-1);started.setHours(16,0,0,0);return{id:`demo-${person.id}-exercise-${index}`,exerciseType:index%2?"Cardio":"Resistance",durationMinutes:42+(index%4)*5,intensity:3+(index%2),recoveryScore:82-(index%5)*3,startedAt:started.toISOString(),source:"SIMULATED",notes:"DEMO / SIMULATED · sesiune de exerciții fictivă."};});
        });
        this.demoTimeline=timeline; this.demoExercise=exercise;
        return {crew,alerts,monitoring:null,source:"DEMO / SIMULATED"};
    }

    latestMetrics(metrics = []) {
        const sorted = [...metrics].filter(metric => metric.value !== null && metric.value !== undefined).sort((a, b) => (Date.parse(b.measuredAt || "") || 0) - (Date.parse(a.measuredAt || "") || 0));
        const latest = new Map();
        sorted.forEach(metric => { if (!latest.has(metric.metricType)) latest.set(metric.metricType, metric); });
        return latest;
    }

    lastDataAt(person) {
        const values = [person.latestCheckInAt, ...[...this.latestMetrics(person.metrics).values()].map(metric => metric.measuredAt)].filter(Boolean).map(value => ({value, time: Date.parse(value)})).filter(item => Number.isFinite(item.time));
        return values.sort((a, b) => b.time - a.time)[0]?.value || null;
    }

    status(person, alerts = [], now = Date.now()) {
        if (!this.isApi) {
            return {code: "GRAY", label: "DEMO / SIMULATED", reason: "Datele și alertele sunt exemple sintetice; nu reprezintă status operațional sau clasificare clinică."};
        }
        const active = alerts.filter(alert => String(alert.astronautId) === String(person.astronautId) && alert.status !== "RESOLVED");
        const realAlerts = active.filter(alert => alert.source !== "SIMULATED");
        const demoAlerts = active.filter(alert => alert.source === "SIMULATED");
        if (realAlerts.some(alert => alert.severity === "CRITICAL")) return {code: "RED", label: "Critical · backend alert", reason: "Există o alertă backend CRITICAL neînchisă."};
        const latest = this.latestMetrics(person.metrics);
        if (!latest.size) return realAlerts.length
            ? {code: "YELLOW", label: "Attention required", reason: `${realAlerts.length} alerte backend deschise sau confirmate; biometria curentă nu este disponibilă.`}
            : {code: "GRAY", label: "Not available", reason: "Nu există măsurători disponibile pentru a determina statusul."};
        const latestSources = [...latest.values()].map(metric => metric.source);
        if (latestSources.every(source => source === "SIMULATED")) return {code: "GRAY", label: "DEMO / SIMULATED", reason: "Măsurătorile și alerta asociată sunt sintetice; nu se atribuie un status operațional astronautului."};
        const dataAt = this.lastDataAt(person);
        const stale = !dataAt || now - Date.parse(dataAt) > 24 * 60 * 60 * 1000;
        if (realAlerts.length || demoAlerts.length || stale) return {code: "YELLOW", label: demoAlerts.length && !realAlerts.length ? "DEMO alert · simulated" : "Attention required", reason: demoAlerts.length && !realAlerts.length ? "Există alertă demonstrativă asociată exclusiv unei măsurători simulate." : realAlerts.length ? `${realAlerts.length} alerte backend deschise sau confirmate.` : "Date indisponibile ori ultima activitate depășește 24 de ore."};
        return {code: "GREEN", label: "No open backend alerts", reason: "Există măsurători recente și nu există alerte backend neînchise; nu este un diagnostic."};
    }

    metricValue(metrics, type) {
        const metric = this.latestMetrics(metrics).get(type);
        return metric ? {value: metric.value, unit: metric.unit, measuredAt: metric.measuredAt, source: metric.source} : null;
    }

    activeAlerts(alerts = []) { return alerts.filter(alert => alert.status !== "RESOLVED"); }

    async loadTimeline(astronautId, days = 30, size = 100) {
        if (!this.isApi) return [];
        const from = this.getLocalDate(Math.max(0, days - 1)), to = this.getLocalDate(0);
        const first = await window.apiService.getDoctorTimelinePage(astronautId, {from, to, page: 0, size});
        const items = [...(first?.items || [])];
        for (let page = 1; page < (Number(first?.totalPages) || 1); page += 1) {
            const result = await window.apiService.getDoctorTimelinePage(astronautId, {from, to, page, size});
            items.push(...(result?.items || []));
        }
        return items;
    }

    async loadRecentCrewActivity(crew, days = 30) {
        if (!this.isApi) {
            const cutoff = Date.now() - days * 86400000;
            return crew.flatMap(person => (this.demoTimeline?.[person.astronautId || person.id] || [])
                .filter(item => Date.parse(item.timestamp) >= cutoff)
                .map(item => ({...item, astronautId:person.astronautId || person.id, astronautName:person.fullName || person.name})));
        }
        const result = await Promise.allSettled(crew.map(person => window.apiService.getDoctorTimelinePage(person.astronautId, {from: this.getLocalDate(Math.max(0, days - 1)), to: this.getLocalDate(0), page: 0, size: 10})));
        return result.flatMap((response, index) => response.status === "fulfilled" ? (response.value?.items || []).map(item => ({...item, astronautId: crew[index].astronautId, astronautName: crew[index].fullName})) : []);
    }
}
window.MedicalPortalData = MedicalPortalData;
