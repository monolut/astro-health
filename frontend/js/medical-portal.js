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
        const metricResults = await Promise.allSettled(crew.map(person => window.apiService.getDoctorMetricPage(person.astronautId, {page: 0, size: 100})));
        crew.forEach((person, index) => {
            const result = metricResults[index];
            person.metrics = result.status === "fulfilled" ? (result.value?.content || []) : [];
            if (!person.metrics.length && person.latestMeasurement) person.metrics = [person.latestMeasurement];
            person.metricLoadError = result.status === "rejected" ? result.reason?.message : "";
        });
        return {crew, alerts: Array.isArray(alerts) ? alerts : [], monitoring, source: "REAL"};
    }

    loadDemoCrewData() {
        const crew = (DEMO_DATA.astronauts || []).map(person => {
            const vitals = DEMO_DATA.vitals?.[person.id] || {};
            const metrics = [];
            const push = (type, value, unit) => { if (value !== undefined && value !== null && value !== "") metrics.push({metricType: type, value, unit, measuredAt: null, source: "DEMO"}); };
            push("HEART_RATE", vitals.heartRate?.value, vitals.heartRate?.unit || "bpm");
            push("SPO2", vitals.spo2?.value, vitals.spo2?.unit || "%");
            push("TEMPERATURE", vitals.temperature?.value, vitals.temperature?.unit || "°C");
            const bp = String(vitals.bloodPressure?.value || "").match(/^\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*$/);
            if (bp) { push("BLOOD_PRESSURE_SYSTOLIC", bp[1], "mmHg"); push("BLOOD_PRESSURE_DIASTOLIC", bp[2], "mmHg"); }
            const severity = Object.values(vitals).some(item => item?.status === "critical") ? "CRITICAL" : Object.values(vitals).some(item => item?.status === "warning") ? "MEDIUM" : null;
            return {astronautId: person.id, fullName: person.name, missionName: person.mission, latestMeasurement: null, latestCheckInAt: null, lastActivityAt: null, activeAlertCount: severity ? 1 : 0, acknowledgedAlertCount: 0, metricSummaries: [], metrics, demoStatus: severity};
        });
        return {crew, alerts: [], monitoring: null, source: "DEMO"};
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
            if (person.demoStatus === "CRITICAL") return {code: "RED", label: "Critical · DEMO", reason: "Indicator demonstrativ marcat critical."};
            if (person.demoStatus === "MEDIUM") return {code: "YELLOW", label: "Attention required · DEMO", reason: "Indicator demonstrativ marcat warning."};
            return {code: "GREEN", label: "No demo warning · DEMO", reason: "Status demonstrativ; nu reprezintă clasificare clinică."};
        }
        const active = alerts.filter(alert => String(alert.astronautId) === String(person.astronautId) && alert.status !== "RESOLVED");
        if (active.some(alert => alert.severity === "CRITICAL")) return {code: "RED", label: "Critical · backend alert", reason: "Există o alertă backend CRITICAL neînchisă."};
        const latest = this.latestMetrics(person.metrics);
        if (!latest.size) return active.length
            ? {code: "YELLOW", label: "Attention required", reason: `${active.length} alerte backend deschise sau confirmate; biometria curentă nu este disponibilă.`}
            : {code: "GRAY", label: "Not available", reason: "Nu există măsurători disponibile pentru a determina statusul."};
        const dataAt = this.lastDataAt(person);
        const stale = !dataAt || now - Date.parse(dataAt) > 24 * 60 * 60 * 1000;
        if (active.length || stale) return {code: "YELLOW", label: "Attention required", reason: active.length ? `${active.length} alerte backend deschise sau confirmate.` : stale ? "Date indisponibile ori ultima activitate depășește 24 de ore." : "Datele necesită verificare."};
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
        if (!this.isApi) return [];
        const result = await Promise.allSettled(crew.map(person => window.apiService.getDoctorTimelinePage(person.astronautId, {from: this.getLocalDate(Math.max(0, days - 1)), to: this.getLocalDate(0), page: 0, size: 10})));
        return result.flatMap((response, index) => response.status === "fulfilled" ? (response.value?.items || []).map(item => ({...item, astronautId: crew[index].astronautId, astronautName: crew[index].fullName})) : []);
    }
}
window.MedicalPortalData = MedicalPortalData;
