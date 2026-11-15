class MedicalPortalData {
    constructor() {
        this.isApi = Boolean(window.apiService?.isApiMode);
        this.loadedAt = new Date();
    }

    escape(value) { return typeof escapeHtml === "function" ? escapeHtml(value) : String(value ?? ""); }
    date(value) { return value ? new Date(value).toLocaleString("en-GB", {dateStyle: "medium", timeStyle: "short"}) : "Not available"; }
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
        const round = (value, precision = 1) => Number(value.toFixed(precision));
        (DEMO_DATA.astronauts || []).forEach((person, astronautIndex) => {
            const metrics = [];
            const vitals = DEMO_DATA.vitals?.[person.id] || {};
            const baselinePulse = Number(vitals.heartRate?.value) || 72;
            const bp = String(vitals.bloodPressure?.value || "118/76").match(/(\d+)\/(\d+)/);
            for (let daysAgo = 89; daysAgo >= 0; daysAgo--) {
                const day = new Date(now);
                day.setDate(day.getDate() - daysAgo);
                day.setHours(7, 30, 0, 0);
                const noise = salt => { const value = Math.sin((daysAgo + 1) * 12.9898 + astronautIndex * 78.233 + salt * 37.719) * 43758.5453; return (value - Math.floor(value)) * 2 - 1; };
                const wave = 0.52 * Math.sin((daysAgo + 1) * 0.23 + astronautIndex * 1.31) + 0.31 * Math.sin((daysAgo + 1) * 0.71 + astronautIndex * 2.23) + 0.17 * noise(1);
                const tired = daysAgo < 3 && astronautIndex === 0;
                const add = (metricType, value, unit, precision = 1) => metrics.push({metricType, value: round(value, precision), unit, measuredAt: day.toISOString(), source: "SIMULATED"});
                add("HEART_RATE", baselinePulse + wave * 3.2 + noise(2) * 2.1, "bpm", 0);
                add("RESTING_HEART_RATE", Math.max(52, baselinePulse - 14 + wave * 1.5 + noise(3) * 1.2), "bpm", 0);
                add("SPO2", (Number(vitals.spo2?.value) || 98) + wave * 0.25 + noise(4) * 0.2, "%");
                add("CARDIOVASCULAR_STATUS", 4.05 + wave * 0.13 + noise(5) * 0.08, "score_1_5");
                add("BLOOD_PRESSURE_SYSTOLIC", (Number(bp?.[1]) || 118) + wave * 2.5 + noise(6) * 2, "mmHg", 0);
                add("BLOOD_PRESSURE_DIASTOLIC", (Number(bp?.[2]) || 76) + wave * 1.8 + noise(7) * 2, "mmHg", 0);
                add("BODY_TEMPERATURE", (Number(vitals.temperature?.value) || 36.7) + wave * 0.075 + noise(8) * 0.065, "°C", 2);
                add("BLOOD_GLUCOSE", 91 + wave * 5 + noise(9) * 5, "mg/dL", 0);
                add("BODY_WEIGHT", 72 + astronautIndex * 3 + Math.sin(daysAgo * 0.07 + astronautIndex) * 0.48 + noise(10) * 0.15, "kg");
                add("BMI", 22.1 + astronautIndex * 0.5 + Math.sin(daysAgo * 0.07 + astronautIndex) * 0.16 + noise(11) * 0.05, "kg/m²");
                const storedBoneDensity = Number(vitals.boneDensity?.value);
                const boneDensityBase = Number.isFinite(storedBoneDensity) && storedBoneDensity > 10 ? 1.08 : storedBoneDensity || 1.08;
                add("BONE_DENSITY", boneDensityBase - (89 - daysAgo) * 0.0003 + wave * 0.0015 + noise(12) * 0.0015, "g/cm²", 3);
                add("MUSCLE_MASS", 30 + astronautIndex + Math.sin(daysAgo * 0.06 + astronautIndex) * 0.35 + noise(13) * 0.2, "kg");
                add("SLEEP_DURATION", tired ? 5.2 + noise(14) * 0.35 : 7.15 + wave * 0.3 + noise(14) * 0.42, "h");
                add("SLEEP_QUALITY", tired ? 2.4 + noise(15) * 0.2 : 3.65 + wave * 0.18 + noise(15) * 0.3, "score_1_5");
                add("SLEEP_INTERRUPTION_COUNT", tired ? 3 : Math.max(0, Math.round(1 + Math.abs(wave) + noise(16))), "count", 0);
                add("SLEEP_SCHEDULE_DEVIATION", Math.max(4, 20 + Math.abs(wave) * 12 + noise(17) * 13), "min", 0);
                add("RECOVERY_SCORE", tired ? 66 + noise(18) * 4 : 83 + wave * 4 + noise(18) * 5, "%", 0);
                add("FATIGUE_LEVEL", tired ? 3.8 + noise(19) * 0.2 : 2.1 + Math.abs(wave) * 0.45 + noise(19) * 0.35, "score_1_5");
                add("STRESS_LEVEL", 2.1 + Math.abs(wave) * 0.35 + noise(20) * 0.65, "score_1_5");
                add("ANXIETY_LEVEL", 1.6 + Math.abs(wave) * 0.2 + noise(21) * 0.3, "score_1_5");
                add("MOOD_LEVEL", 3.5 + wave * 0.16 + noise(22) * 0.28, "score_1_5");
                add("WELLBEING_LEVEL", 3.7 + wave * 0.12 + noise(23) * 0.2, "score_1_5");
                add("PHYSICAL_ACTIVITY_LEVEL", 3.3 + wave * 0.2 + noise(24) * 0.3, "score_1_5");
                if (daysAgo % 2 === 0) {
                    add("EXERCISE_DURATION", 38 + Math.round(Math.abs(noise(25)) * 23), "min", 0);
                    add("EXERCISE_INTENSITY", Math.min(5, Math.max(2, 3.5 + noise(26) * 1.1)), "score_1_5");
                    add("POST_EXERCISE_RECOVERY", 80 + wave * 3 + noise(27) * 7, "%", 0);
                }
                add("WATER_INTAKE", 2200 + wave * 100 + noise(28) * 240, "mL", 0);
                add("CALORIE_INTAKE", 2320 + wave * 75 + noise(29) * 165, "kcal", 0);
                add("NUTRITION_SCORE", 81 + wave * 3 + noise(30) * 6, "%", 0);
                add("HYDRATION_STATUS", 85 + wave * 2 + noise(31) * 5, "%", 0);
                add("RADIATION_EXPOSURE", Math.max(0.04, 0.16 + Math.abs(wave) * 0.045 + noise(32) * 0.035), "mSv", 3);
                add("OXYGEN_CONCENTRATION", 20.9 + wave * 0.025 + noise(33) * 0.025, "%", 2);
                add("CO2_CONCENTRATION", 820 + wave * 32 + noise(34) * 48, "ppm", 0);
                add("ENVIRONMENT_TEMPERATURE", 22 + wave * 0.22 + noise(35) * 0.3, "°C", 1);
                add("HUMIDITY", 44 + wave * 1.5 + noise(36) * 2.5, "%", 0);
                add("CABIN_PRESSURE", 101.2 + wave * 0.14 + noise(37) * 0.18, "kPa", 2);
                add("SUIT_PRESSURE", 29.6 + wave * 0.08 + noise(38) * 0.1, "kPa", 2);
            }
            const latestAt = metrics[metrics.length - 1]?.measuredAt;
            const alertType = astronautIndex === 0 ? "SLEEP_DEFICIT" : astronautIndex === 1 ? "ELEVATED_HEART_RATE" : "HIGH_FATIGUE";
            const alertTitle = astronautIndex === 0 ? "DEMO · Short sleep trend to review" : astronautIndex === 1 ? "DEMO · Pulse variation to review" : "DEMO · Recovery observation";
            const alert = {id: `demo-${person.id}-alert-1`, astronautId: person.id, astronautName: person.name, type: alertType, metricType: alertType === "SLEEP_DEFICIT" ? "SLEEP_DURATION" : alertType === "ELEVATED_HEART_RATE" ? "HEART_RATE" : "RECOVERY_SCORE", metricValue: alertType === "SLEEP_DEFICIT" ? 5.8 : alertType === "ELEVATED_HEART_RATE" ? baselinePulse : 72, metricUnit: alertType === "SLEEP_DEFICIT" ? "h" : "bpm", severity: "MEDIUM", title: alertTitle, description: "Fictional example for demonstration purposes. Verify source measurements and context before making any decisions.", status: "ACTIVE", source: "SIMULATED", createdAt: latestAt};
            alerts.push(alert);
            crew.push({astronautId: person.id, fullName: person.name, missionName: person.mission, nationality: "DEMO", metrics, latestMeasurement: metrics.at(-1), latestCheckInAt: latestAt, latestCheckInType: "EVENING", lastActivityAt: latestAt, activeAlertCount: 1, acknowledgedAlertCount: 0, metricSummaries: [], demoStatus: astronautIndex === 2 ? null : "MEDIUM"});
            const events = [];
            for (let daysAgo = 29; daysAgo >= 0; daysAgo--) for (const [type, hour] of [["MORNING", 7], ["AFTERNOON", 14], ["EVENING", 20]]) {
                const time = new Date(now); time.setDate(time.getDate() - daysAgo); time.setHours(hour, 0, 0, 0);
                events.push({eventType: `${type}_CHECK_IN`, checkInType: type, timestamp: time.toISOString(), symptomSeverity: daysAgo < 3 && astronautIndex === 0 ? "Mild" : "None", reportedSymptoms: daysAgo < 3 && astronautIndex === 0 ? "Restless sleep" : "", observations: "DEMO / SIMULATED · fictional check-in for log demonstration.", metrics: []});
            }
            timeline[person.id] = events.reverse();
            exercise[person.id] = Array.from({length: 18}, (_, index) => { const started = new Date(now); started.setDate(started.getDate() - index * 4 - 1); started.setHours(16, 0, 0, 0); return {id: `demo-${person.id}-exercise-${index}`, exerciseType: index % 2 ? "Cardio" : "Resistance", durationMinutes: 42 + (index % 4) * 5, intensity: 3 + (index % 2), recoveryScore: 82 - (index % 5) * 3, startedAt: started.toISOString(), source: "SIMULATED", notes: "DEMO / SIMULATED · fictional exercise session."}; });
        });
        this.demoTimeline = timeline; this.demoExercise = exercise;
        return {crew, alerts, monitoring: null, source: "DEMO / SIMULATED"};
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
            return {code: "GRAY", label: "DEMO / SIMULATED", reason: "Data and alerts are synthetic examples; they do not represent operational status or clinical classification."};
        }
        const active = alerts.filter(alert => String(alert.astronautId) === String(person.astronautId) && alert.status !== "RESOLVED");
        const realAlerts = active.filter(alert => alert.source !== "SIMULATED");
        const demoAlerts = active.filter(alert => alert.source === "SIMULATED");
        if (realAlerts.some(alert => alert.severity === "CRITICAL")) return {code: "RED", label: "Critical · backend alert", reason: "There is an unclosed CRITICAL backend alert."};
        const latest = this.latestMetrics(person.metrics);
        if (!latest.size) return realAlerts.length
            ? {code: "YELLOW", label: "Attention required", reason: `${realAlerts.length} open or acknowledged backend alerts; current biometrics are unavailable.`}
            : {code: "GRAY", label: "Not available", reason: "No measurements are available to determine status."};
        const latestSources = [...latest.values()].map(metric => metric.source);
        if (latestSources.every(source => source === "SIMULATED")) return {code: "GRAY", label: "DEMO / SIMULATED", reason: "Measurements and associated alerts are synthetic; no operational status is assigned to the astronaut."};
        const dataAt = this.lastDataAt(person);
        const stale = !dataAt || now - Date.parse(dataAt) > 24 * 60 * 60 * 1000;
        if (realAlerts.length || demoAlerts.length || stale) return {code: "YELLOW", label: demoAlerts.length && !realAlerts.length ? "DEMO alert · simulated" : "Attention required", reason: demoAlerts.length && !realAlerts.length ? "A demo alert is associated exclusively with a simulated measurement." : realAlerts.length ? `${realAlerts.length} open or acknowledged backend alerts.` : "Data is unavailable or last activity exceeds 24 hours."};
        return {code: "GREEN", label: "No open backend alerts", reason: "Recent measurements are available and there are no open backend alerts; this is not a diagnosis."};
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
                .map(item => ({...item, astronautId: person.astronautId || person.id, astronautName: person.fullName || person.name})));
        }
        const result = await Promise.allSettled(crew.map(person => window.apiService.getDoctorTimelinePage(person.astronautId, {from: this.getLocalDate(Math.max(0, days - 1)), to: this.getLocalDate(0), page: 0, size: 10})));
        return result.flatMap((response, index) => response.status === "fulfilled" ? (response.value?.items || []).map(item => ({...item, astronautId: crew[index].astronautId, astronautName: crew[index].fullName})) : []);
    }
}
window.MedicalPortalData = MedicalPortalData;