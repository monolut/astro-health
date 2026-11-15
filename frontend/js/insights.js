/* ASTRA Health frontend statistical analysis. All functions are deterministic and operate on backend history. */
const ASTRA_METRIC_LABELS = {
    HEART_RATE: "Heart rate", RESTING_HEART_RATE: "Resting heart rate", CARDIOVASCULAR_STATUS: "Cardiovascular status · self-reported",
    SPO2: "Oxygen saturation", BLOOD_PRESSURE_SYSTOLIC: "Blood pressure · systolic",
    BLOOD_PRESSURE_DIASTOLIC: "Blood pressure · diastolic", BODY_TEMPERATURE: "Body temperature",
    BLOOD_GLUCOSE: "Blood glucose", BODY_WEIGHT: "Body weight", BMI: "BMI", BONE_DENSITY: "Bone density", MUSCLE_MASS: "Muscle mass", SLEEP_DURATION: "Sleep duration",
    SLEEP_INTERRUPTION_COUNT: "Sleep interruptions", SLEEP_SCHEDULE_DEVIATION: "Sleep schedule deviation", RECOVERY_SCORE: "Recovery score",
    SLEEP_QUALITY: "Sleep quality · ordinal", MOOD_LEVEL: "Mood · ordinal", STRESS_LEVEL: "Stress · ordinal",
    FATIGUE_LEVEL: "Fatigue · ordinal", WELLBEING_LEVEL: "General wellbeing · ordinal", ANXIETY_LEVEL: "Perceived strain · ordinal",
    EXERCISE_DURATION: "Exercise duration", EXERCISE_INTENSITY: "Exercise intensity · ordinal", PHYSICAL_ACTIVITY_LEVEL: "Physical activity · ordinal",
    POST_EXERCISE_RECOVERY: "Post-exercise recovery", WATER_INTAKE: "Water intake", CALORIE_INTAKE: "Calorie intake",
    NUTRITION_SCORE: "Nutrition score", HYDRATION_STATUS: "Hydration status", RADIATION_EXPOSURE: "Radiation exposure",
    OXYGEN_CONCENTRATION: "Cabin oxygen", CO2_CONCENTRATION: "Cabin CO₂", ENVIRONMENT_TEMPERATURE: "Cabin temperature",
    HUMIDITY: "Cabin humidity", CABIN_PRESSURE: "Cabin pressure", SUIT_PRESSURE: "Suit pressure"
};
const ASTRA_CONTINUOUS_METRICS = new Set(["HEART_RATE", "RESTING_HEART_RATE", "SPO2", "BLOOD_PRESSURE_SYSTOLIC", "BLOOD_PRESSURE_DIASTOLIC", "BODY_TEMPERATURE", "BLOOD_GLUCOSE", "BODY_WEIGHT", "BMI", "BONE_DENSITY", "MUSCLE_MASS", "SLEEP_DURATION", "SLEEP_INTERRUPTION_COUNT", "SLEEP_SCHEDULE_DEVIATION", "RECOVERY_SCORE", "EXERCISE_DURATION", "POST_EXERCISE_RECOVERY", "WATER_INTAKE", "CALORIE_INTAKE", "NUTRITION_SCORE", "HYDRATION_STATUS", "RADIATION_EXPOSURE", "OXYGEN_CONCENTRATION", "CO2_CONCENTRATION", "ENVIRONMENT_TEMPERATURE", "HUMIDITY", "CABIN_PRESSURE", "SUIT_PRESSURE"]);
const ASTRA_MIN_BASELINE = 20;
const ASTRA_MIN_TOTAL = 35;

const AstraStatisticalAnalysis = {
    mean(values) { return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null; },
    median(values) {
        if (!values.length) return null;
        const ordered = [...values].sort((a, b) => a - b), middle = Math.floor(ordered.length / 2);
        return ordered.length % 2 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2;
    },
    sampleStd(values) {
        if (values.length < 2) return null;
        const avg = this.mean(values);
        return Math.sqrt(values.reduce((sum, value) => sum + ((value - avg) ** 2), 0) / (values.length - 1));
    },
    rank(values) {
        const sorted = values.map((value, index) => ({value, index})).sort((a, b) => a.value - b.value);
        const ranks = Array(values.length);
        for (let i = 0; i < sorted.length;) {
            let end = i + 1;
            while (end < sorted.length && sorted[end].value === sorted[i].value) end += 1;
            const averageRank = ((i + 1) + end) / 2;
            for (let j = i; j < end; j += 1) ranks[sorted[j].index] = averageRank;
            i = end;
        }
        return ranks;
    },
    correlation(x, y) {
        if (x.length !== y.length || x.length < 3) return null;
        const mx = this.mean(x), my = this.mean(y);
        const numerator = x.reduce((sum, value, i) => sum + ((value - mx) * (y[i] - my)), 0);
        const dx = Math.sqrt(x.reduce((sum, value) => sum + ((value - mx) ** 2), 0));
        const dy = Math.sqrt(y.reduce((sum, value) => sum + ((value - my) ** 2), 0));
        return dx && dy ? numerator / (dx * dy) : null;
    },
    analyze(values, baselineCount = ASTRA_MIN_BASELINE) {
        const baselineValues = values.slice(0, baselineCount);
        const center = this.mean(baselineValues), sigma = this.sampleStd(baselineValues), tail = values.slice(baselineCount);
        return {baselineValues, center, sigma, tail, baselineCount, sufficient: values.length >= ASTRA_MIN_TOTAL && baselineValues.length >= ASTRA_MIN_BASELINE && Number.isFinite(sigma) && sigma > 0};
    },
    detectRules(values, center, sigma, offset) {
        const flags = new Map();
        const flag = (rule, indices, description, method = "Nelson") => {
            if (!flags.has(`${method}:${rule}`)) flags.set(`${method}:${rule}`, {method, rule, description, indices: new Set()});
            indices.forEach(index => flags.get(`${method}:${rule}`).indices.add(index + offset));
        };
        const sign = value => value > center ? 1 : value < center ? -1 : 0;
        for (let i = 0; i < values.length; i += 1) {
            if (Math.abs(values[i] - center) > 3 * sigma) flag("Rule 1", [i], "A single point exceeds ±3σ from the centerline.");
            if (i >= 8) {
                const window = values.slice(i - 8, i + 1), signs = window.map(sign);
                if (signs.every(s => s === 1) || signs.every(s => s === -1)) flag("Rule 2", Array.from({length: 9}, (_, j) => i - 8 + j), "Nine consecutive points are on the same side of the baseline mean.");
            }
            if (i >= 5) {
                const window = values.slice(i - 5, i + 1), diffs = window.slice(1).map((v, j) => Math.sign(v - window[j]));
                if (diffs.every(s => s === 1) || diffs.every(s => s === -1)) flag("Rule 3", Array.from({length: 6}, (_, j) => i - 5 + j), "Six consecutive points strictly increase or decrease.");
            }
            if (i >= 13) {
                const window = values.slice(i - 13, i + 1), diffs = window.slice(1).map((v, j) => Math.sign(v - window[j]));
                if (diffs.every((s, j) => s !== 0 && (j === 0 || s !== diffs[j - 1]))) flag("Rule 4", Array.from({length: 14}, (_, j) => i - 13 + j), "Fourteen points consistently alternate up and down.");
            }
            if (i >= 2) {
                const start = i - 2, window = values.slice(start, i + 1);
                for (const direction of [-1, 1]) {
                    const extreme = window.map((v, j) => direction * (v - center) > 2 * sigma ? start + j : -1).filter(j => j >= 0);
                    if (extreme.length >= 2) flag("Rule 5", extreme, "Two out of three points exceed the 2σ threshold on the same side.");
                }
            }
            if (i >= 4) {
                const start = i - 4, window = values.slice(start, i + 1);
                for (const direction of [-1, 1]) {
                    const extreme = window.map((v, j) => direction * (v - center) > sigma ? start + j : -1).filter(j => j >= 0);
                    if (extreme.length >= 4) flag("Rule 6", extreme, "Four out of five points exceed the 1σ threshold on the same side.");
                }
            }
            if (i >= 14) {
                const window = values.slice(i - 14, i + 1);
                if (window.every(v => Math.abs(v - center) <= sigma)) flag("Rule 7", Array.from({length: 15}, (_, j) => i - 14 + j), "Fifteen consecutive points fall within the ±1σ zone.");
            }
            if (i >= 7) {
                const window = values.slice(i - 7, i + 1);
                if (window.every(v => Math.abs(v - center) > sigma)) flag("Rule 8", Array.from({length: 8}, (_, j) => i - 7 + j), "Eight consecutive points fall outside the ±1σ zone, with no central points.");
            }
        }
        // Western Electric equivalents are merged into the same event to avoid duplicate alerts.
        const equivalents = [["Rule 1", "WE Rule 1"], ["Rule 5", "WE Rule 2"], ["Rule 6", "WE Rule 3"]];
        equivalents.forEach(([nelson, western]) => {
            const source = flags.get(`Nelson:${nelson}`);
            if (source) flags.set(`Western Electric:${western}`, {...source, method: "Western Electric", rule: western});
        });
        for (let i = 7; i < values.length; i += 1) {
            const window = values.slice(i - 7, i + 1), signs = window.map(sign);
            if (signs.every(s => s === 1) || signs.every(s => s === -1)) flag("WE Rule 4", Array.from({length: 8}, (_, j) => i - 7 + j), "Eight consecutive points are on the same side of the mean (Western Electric).", "Western Electric");
        }
        return [...flags.values()];
    },
    movingAverage(values, window) { return values.map((_, index) => index + 1 < window ? null : this.mean(values.slice(index - window + 1, index + 1))); },
    ewma(values, center, sigma, lambda = 0.2) {
        let current = center;
        return values.map((value, index) => {
            current = lambda * value + (1 - lambda) * current;
            const limit = 3 * sigma * Math.sqrt((lambda / (2 - lambda)) * (1 - ((1 - lambda) ** (2 * (index + 1)))));
            return {value: current, upper: center + limit, lower: center - limit};
        });
    },
    cusum(values, center, sigma, k = 0.5, h = 5) {
        let positive = 0, negative = 0;
        return values.map(value => {
            positive = Math.max(0, positive + ((value - center) / sigma) - k);
            negative = Math.max(0, negative - ((value - center) / sigma) - k);
            return {positive, negative, signal: positive > h || negative > h};
        });
    }
};
window.AstraStatisticalAnalysis = AstraStatisticalAnalysis;

class HealthInsightsManager {
    constructor() {
        this.chart = null;
        this.cusumChart = null;
        this.correlationChart = null;
        this.rawMetrics = [];
        this.dailySeries = [];
        this.analyses = new Map();
        this.events = [];
        this.backendPatterns = [];
        this.timeline = [];
        this.selectedMetricKey = "";
        this.sourceLabel = "REAL";
        this.init();
    }

    init() {
        const now = new Date(), to = this.dateInput(now), from = new Date(now); from.setUTCDate(from.getUTCDate() - 89);
        document.getElementById("dateFrom").value = this.dateInput(from);
        document.getElementById("dateTo").value = this.dateInput(to);
        document.getElementById("analyzeBtn").addEventListener("click", () => this.load());
        document.getElementById("rangeSelect").addEventListener("change", event => {
            const end = new Date(document.getElementById("dateTo").value + "T00:00:00Z");
            const start = new Date(end); start.setUTCDate(start.getUTCDate() - Number(event.target.value) + 1);
            document.getElementById("dateFrom").value = this.dateInput(start);
            this.load();
        });
        document.getElementById("metricSelect").addEventListener("change", event => { this.selectedMetricKey = event.target.value; this.renderSelectedAnalysis(); });
        document.getElementById("correlationPairSelect").addEventListener("change", () => this.renderCorrelationChart());
        ["eventMetricFilter", "eventMethodFilter", "eventFrom", "eventTo"].forEach(id => document.getElementById(id).addEventListener("change", () => this.renderEvents()));
        document.getElementById("astronautSelect").addEventListener("change", () => this.load());
        window.addEventListener("astra:modechange", () => this.load());
        let wasHidden = false;
        document.addEventListener("visibilitychange", () => {
            if (document.hidden) wasHidden = true;
            else if (wasHidden && window.apiService?.isApiMode) { wasHidden = false; this.load(); }
        });
        this.load();
    }

    dateInput(date) { return new Date(date).toISOString().slice(0, 10); }
    escape(value) { return window.escapeHtml ? window.escapeHtml(value) : String(value ?? ""); }
    currentAstronautId() {
        if (window.authService?.getSession()?.role === "DOCTOR") return document.getElementById("astronautSelect").value || null;
        return window.authService?.getSession()?.astronautId || window.authService?.getCurrentUser()?.astronautId || null;
    }
    async load() {
        const button = document.getElementById("analyzeBtn"); button.disabled = true; button.textContent = "Analyzing…";
        const sourceState = document.getElementById("insightsSourceState");
        if (sourceState && window.apiService?.isApiMode) { sourceState.dataset.state = "loading"; sourceState.querySelector("strong").textContent = "Loading data…"; sourceState.querySelector("small").textContent = "Verifying backend access"; }
        try {
            if (!window.apiService?.isApiMode) return this.renderDemoUnavailable();
            const session = window.authService?.getSession();
            if (session?.role === "DOCTOR") {
                const picker = document.getElementById("astronautSelect"); picker.hidden = false;
                document.getElementById("astronautPickerLabel").hidden = false;
                if (!picker.options.length) {
                    const crew = await window.apiService.getCrewAstronauts();
                    (Array.isArray(crew) ? crew : crew?.content || []).forEach(person => {
                        const option = document.createElement("option"); option.value = person.id; option.textContent = person.fullName || person.name || `Astronaut #${person.id}`; picker.appendChild(option);
                    });
                }
            } else {
                document.getElementById("astronautSelect").hidden = true;
                document.getElementById("astronautPickerLabel").hidden = true;
            }
            const astronautId = this.currentAstronautId();
            if (!astronautId) throw new Error("The session has no associated astronaut or the crew roster is empty.");
            const from = document.getElementById("dateFrom").value, to = document.getElementById("dateTo").value;
            if (!from || !to || from > to) throw new Error("Select a valid date range.");
            if ((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000 > 365) throw new Error("The maximum analysis range is 366 days.");
            const [trendResult, patternsResult, timelineResult] = await Promise.allSettled([
                window.apiService.getHealthTrends(astronautId, {from, to}),
                window.apiService.getHealthPatterns(astronautId),
                window.apiService.getHealthTimeline(astronautId, {from, to})
            ]);
            if (trendResult.status === "rejected") throw trendResult.reason;
            const trend = trendResult.value;
            this.rawMetrics = trend.history || [];
            this.backendPatterns = patternsResult.status === "fulfilled" ? patternsResult.value?.patterns || [] : [];
            this.timeline = timelineResult.status === "fulfilled" ? timelineResult.value?.items || [] : [];
            const simulated = this.rawMetrics.some(point => String(point.source || "").toUpperCase() === "DEMO" || [point.externalReference, point.datasetId, point.sourceFileName].some(value => /demo|simulat/i.test(String(value || ""))));
            this.sourceLabel = simulated ? "DEMO" : "REAL";
            if (sourceState) {
                sourceState.dataset.state = simulated ? "demo" : "api";
                sourceState.querySelector("strong").textContent = simulated ? "Demo data" : "Backend data";
                sourceState.querySelector("small").textContent = `${this.rawMetrics.length} measurements in range · no live sensors`;
            }
            this.prepareSeries();
            this.renderAll();
            if (patternsResult.status === "rejected" || timelineResult.status === "rejected") this.showPartialApiWarning(patternsResult, timelineResult);
        } catch (error) {
            this.renderLoadError(error.message);
        } finally { button.disabled = false; button.textContent = "Analyze"; }
    }

    renderDemoUnavailable() {
        this.sourceLabel = "DEMO"; this.rawMetrics = []; this.dailySeries = []; this.analyses.clear(); this.events = [];
        const sourceState = document.getElementById("insightsSourceState");
        if (sourceState) { sourceState.dataset.state = "demo"; sourceState.querySelector("strong").textContent = "Demo mode"; sourceState.querySelector("small").textContent = "The local series has no calendar dates"; }
        const series = DEMO_DATA?.history;
        const available = (series?.heartRate?.length || 0) + (series?.spo2?.length || 0);
        document.getElementById("overviewGrid").innerHTML = `<div class="stat"><small>Data source</small><strong>DEMO</strong><small>Local demo dataset</small></div><div class="stat"><small>Demo values</small><strong>${available}</strong><small>No verifiable calendar</small></div><div class="stat"><small>Monitoring</small><strong>Insufficient data</strong><small>No health score is estimated</small></div>`;
        document.getElementById("overviewNote").textContent = "The local demo series has only six values without a verifiable calendar date for each point. Reproducible temporal analysis is not possible; artificial points or dates are not generated.";
        document.getElementById("metricSelect").innerHTML = "<option>No calendar-dated time series</option>";
        document.getElementById("eventMetricFilter").innerHTML = "<option value=\"all\">All</option>";
        document.getElementById("baselineGrid").innerHTML = "<div class=\"empty\">DEMO · Insufficient Data for Statistical Analysis</div>";
        document.getElementById("metricSummary").innerHTML = "<strong>DEMO · insufficient data</strong><p>At least 20 reference days and 15 monitoring days with verifiable calendar timestamps are required.</p>";
        document.getElementById("methodsStatus").textContent = "Nelson, Western Electric, Shewhart, EWMA, and CUSUM inactive: insufficient calendar dates.";
        document.getElementById("trendCards").innerHTML = "<div class=\"empty\">Moving averages and rate of change require a series with reliable dates.</div>";
        document.getElementById("correlationResults").innerHTML = "<div class=\"empty\">DEMO · Insufficient Data for Statistical Analysis</div>";
        document.getElementById("backendPatterns").innerHTML = "<div class=\"empty\">DEMO · backend endpoints are disabled.</div>";
        document.getElementById("healthTimeline").innerHTML = "<div class=\"empty\">Simulated timeline is not displayed.</div>";
        document.getElementById("criticalEvents").innerHTML = "<div class=\"empty\">No signals generated. DEMO.</div>";
        document.getElementById("qualityList").innerHTML = "<li>Demo data lacks calendar timestamps and is insufficient.</li><li>No analysis, thresholds, or fabricated alerts.</li>";
        this.clearChart();
        this.renderCorrelationChart();
    }

    prepareSeries() {
        this.dailySeries = [];
        const groups = new Map(), seen = new Set();
        this.quality = {invalid: 0, duplicates: 0, missingUnit: 0, mixedSources: 0, gaps: 0};
        this.rawMetrics.forEach(point => {
            const value = Number(point.value), time = Date.parse(point.measuredAt);
            if (!point.metricType || !Number.isFinite(value) || !Number.isFinite(time)) { this.quality.invalid += 1; return; }
            if (!point.unit) { this.quality.missingUnit += 1; return; }
            const identity = `${point.metricType}|${point.unit}|${time}`;
            if (seen.has(identity)) { this.quality.duplicates += 1; return; }
            seen.add(identity);
            const key = `${point.metricType}|${point.unit}`;
            if (!groups.has(key)) groups.set(key, {key, metricType: point.metricType, unit: point.unit, points: []});
            groups.get(key).points.push({...point, numericValue: value, timestamp: time, day: new Date(time).toISOString().slice(0, 10)});
        });
        groups.forEach(group => {
            const byDay = new Map();
            group.points.sort((a, b) => a.timestamp - b.timestamp).forEach(point => {
                if (!byDay.has(point.day)) byDay.set(point.day, {values: [], timestamps: []});
                byDay.get(point.day).values.push(point.numericValue);
                byDay.get(point.day).timestamps.push(new Date(point.timestamp).toISOString());
            });
            const daily = [...byDay.entries()].map(([day, bucket]) => ({day, value: AstraStatisticalAnalysis.median(bucket.values), count: bucket.values.length, timestamps: bucket.timestamps})).sort((a, b) => a.day.localeCompare(b.day));
            const baselineCount = ASTRA_MIN_BASELINE;
            const stat = AstraStatisticalAnalysis.analyze(daily.map(point => point.value), baselineCount);
            const record = {...group, daily, stat, baselineCount};
            if (daily.length > 1) {
                const gaps = daily.slice(1).filter((point, index) => (Date.parse(`${point.day}T00:00:00Z`) - Date.parse(`${daily[index].day}T00:00:00Z`)) > 86400000).length;
                this.quality.gaps += gaps;
            }
            if (stat.sufficient && ASTRA_CONTINUOUS_METRICS.has(group.metricType)) this.computeEvents(record);
            else if (daily.length < ASTRA_MIN_TOTAL) this.events.push(this.dataWarning(record, `Insufficient Data for Statistical Analysis: ${daily.length} valid days; at least ${ASTRA_MIN_TOTAL} (${ASTRA_MIN_BASELINE} baseline + 15 monitoring) are required.`));
            else if (!ASTRA_CONTINUOUS_METRICS.has(group.metricType)) this.events.push(this.dataWarning(record, "Ordinal metric; SPC rules for continuous variables are not enabled."));
            this.dailySeries.push(record);
        });
        if (this.quality.invalid) this.events.push(this.dataWarning({metricType: null, unit: "", daily: []}, `${this.quality.invalid} invalid values or timestamps were excluded. Verify the source and original record.`));
        if (this.quality.duplicates) this.events.push(this.dataWarning({metricType: null, unit: "", daily: []}, `${this.quality.duplicates} type+unit+timestamp duplicates were excluded.`));
        if (this.quality.missingUnit) this.events.push(this.dataWarning({metricType: null, unit: "", daily: []}, `${this.quality.missingUnit} observations without a unit were excluded; values are not compared across unknown units.`));
        this.dailySeries.sort((a, b) => (ASTRA_METRIC_LABELS[a.metricType] || a.metricType).localeCompare(ASTRA_METRIC_LABELS[b.metricType] || b.metricType));
        this.mergeEquivalentSignals();
        const selectedExists = this.dailySeries.some(item => item.key === this.selectedMetricKey);
        if (!selectedExists) this.selectedMetricKey = this.dailySeries[0]?.key || "";
        this.updateMetricOptions();
        const sources = new Set(this.rawMetrics.map(point => point.source).filter(Boolean));
        this.quality.mixedSources = sources.size;
    }

    dataWarning(series, description) {
        return {category: "Data Quality Warning", metricType: series.metricType, unit: series.unit, observedValue: null, timestamp: series.daily.at(-1)?.day, method: "Data quality", rule: "Insufficient data", deviation: null, signalSeverity: "N/A", explanation: description, recommendation: "Check the range, unit, source, and recording frequency.", source: this.sourceLabel, categoryClass: "", key: series.key};
    }

    mergeEquivalentSignals() {
        const merged = new Map(), others = [];
        this.events.forEach(event => {
            if (event.category !== "Statistical Signal") { others.push(event); return; }
            const signature = `${event.key}|${(event.indices || []).join(",")}|${event.timestamp}`;
            const equivalents = [...merged.values()].filter(candidate => candidate.key === event.key && candidate.timestamp === event.timestamp);
            const target = merged.get(signature) || equivalents.find(candidate =>
                (candidate.method === "Nelson" && candidate.rule === "Rule 2" && event.method === "Western Electric" && event.rule === "WE Rule 4") ||
                (event.method === "Nelson" && event.rule === "Rule 2" && candidate.method === "Western Electric" && candidate.rule === "WE Rule 4")
            );
            if (!target) { merged.set(signature, {...event, methods: [event.method], rules: [event.rule], explanations: [event.explanation]}); return; }
            if (!target.methods.includes(event.method)) target.methods.push(event.method);
            if (!target.rules.includes(event.rule)) target.rules.push(event.rule);
            if (!target.explanations.includes(event.explanation)) target.explanations.push(event.explanation);
            target.indices = [...new Set([...(target.indices || []), ...(event.indices || [])])].sort((a, b) => a - b);
            if (target.methods.length > 1) target.method = target.methods.join(" + ");
            if (target.rules.length > 1) target.rule = target.rules.join(" / ");
            if (target.explanations.length > 1) target.explanation = target.explanations.join(" ");
        });
        this.events = [...others, ...merged.values()];
    }

    computeEvents(series) {
        const {daily, stat, baselineCount} = series, values = daily.map(item => item.value), {center, sigma} = stat;
        const addGrouped = (method, rule, indices, description) => {
            const sorted = [...indices].sort((a, b) => a - b); if (!sorted.length) return;
            const groups = [];
            sorted.forEach(index => { const last = groups.at(-1); if (!last || index > last.at(-1) + 1) groups.push([index]); else last.push(index); });
            groups.forEach(group => {
                const endIndex = group.at(-1), sample = values[endIndex], deviation = (sample - center) / sigma;
                this.events.push({category: "Statistical Signal", metricType: series.metricType, unit: series.unit, observedValue: sample, timestamp: daily[endIndex].timestamps?.at(-1) || daily[endIndex].day, periodStart: daily[group[0]].day, periodEnd: daily[endIndex].day, method, rule, deviation, signalSeverity: Math.abs(deviation) >= 3 ? "High · statistical" : Math.abs(deviation) >= 2 ? "Moderate · statistical" : "Low · statistical", explanation: description, recommendation: "Repeat or verify the measurement, unit, and operational context; consult approved medical procedures if necessary.", source: this.sourceLabel, indices: group, key: series.key});
            });
        };
        const monitorValues = values.slice(baselineCount), offset = baselineCount;
        AstraStatisticalAnalysis.detectRules(monitorValues, center, sigma, offset).forEach(rule => addGrouped(rule.method, rule.rule, rule.indices, rule.description));
        monitorValues.forEach((value, index) => { if (Math.abs(value - center) > 3 * sigma) addGrouped("Shewhart", "UCL/LCL", [offset + index], "Point exceeds the Shewhart ±3σ control limit."); });
        const ewma = AstraStatisticalAnalysis.ewma(monitorValues, center, sigma), ewmaFlags = ewma.map((point, index) => Math.abs(point.value - center) > (point.upper - center) ? offset + index : -1).filter(index => index >= 0);
        addGrouped("EWMA", "Persistent shift", ewmaFlags, "Exponentially weighted moving average exceeded the dynamic statistical limit (λ=0.2; 3σ). The signal indicates an accumulated shift, not a cause.");
        const cusum = AstraStatisticalAnalysis.cusum(monitorValues, center, sigma), cusumFlags = cusum.map((point, index) => point.signal ? offset + index : -1).filter(index => index >= 0);
        addGrouped("CUSUM", "Cumulative shift", cusumFlags, "Cumulative deviations exceeded h=5σ with allowance k=0.5σ; check gradual shift and measurement conditions.");
    }

    updateMetricOptions() {
        const select = document.getElementById("metricSelect"), filter = document.getElementById("eventMetricFilter"), oldFilter = filter.value;
        select.innerHTML = this.dailySeries.length ? this.dailySeries.map(item => `<option value="${this.escape(item.key)}">${this.escape(ASTRA_METRIC_LABELS[item.metricType] || item.metricType)} · ${this.escape(item.unit)}</option>`).join("") : "<option value=\"\">No measurements in period</option>";
        select.value = this.selectedMetricKey;
        filter.innerHTML = `<option value="all">All indicators</option>${this.dailySeries.map(item => `<option value="${this.escape(item.key)}">${this.escape(ASTRA_METRIC_LABELS[item.metricType] || item.metricType)} · ${this.escape(item.unit)}</option>`).join("")}`;
        filter.value = [...filter.options].some(option => option.value === oldFilter) ? oldFilter : "all";
    }

    renderAll() {
        this.renderOverview(); this.renderSelectedAnalysis(); this.renderEvents(); this.renderTrends(); this.renderCorrelations(); this.renderPatterns(); this.renderTimeline(); this.renderQuality();
    }

    renderOverview() {
        const grid = document.getElementById("overviewGrid");
        if (!this.dailySeries.length) { grid.innerHTML = `<div class="stat"><small>Data source</small><strong>${this.sourceLabel}</strong><small>Backend history</small></div><div class="empty">No calendar-dated measurements exist in the selected range, so statistical analysis cannot be computed.</div>`; document.getElementById("overviewNote").textContent = "Unknown status: missing values are not replaced with zero."; return; }
        const cards = this.dailySeries.slice(0, 6).map(item => { const latest = item.daily.at(-1); return `<div class="stat"><small>${this.escape(ASTRA_METRIC_LABELS[item.metricType] || item.metricType)} · ${this.sourceLabel}</small><strong>${latest.value.toFixed(2)} ${this.escape(item.unit)}</strong><small>Last day: ${this.escape(latest.day)} · ${item.daily.length} days with data</small></div>`; }).join("");
        const signalCount = this.events.filter(event => event.category === "Statistical Signal").length;
        grid.innerHTML = `<div class="stat"><small>Data source</small><strong>${this.sourceLabel}</strong><small>Backend-returned records</small></div>${cards}<div class="stat"><small>Statistical signals</small><strong>${signalCount ? signalCount : "None"}</strong><small>Not a health score</small></div>`;
        document.getElementById("overviewNote").textContent = `${this.rawMetrics.length} records analyzed · ${this.dailySeries.length} indicator/unit combinations. Data comes from the backend and is not clinically validated here.`;
    }

    renderSelectedAnalysis() {
        const series = this.dailySeries.find(item => item.key === this.selectedMetricKey);
        if (!series) { this.clearChart(); document.getElementById("metricSummary").innerHTML = "<strong>Insufficient data for statistical analysis</strong>"; document.getElementById("baselineGrid").innerHTML = "<div class=\"empty\">No baseline is available for the selected indicator.</div>"; document.getElementById("methodsStatus").textContent = "No compatible series available."; return; }
        this.renderChart(series); this.renderSummary(series);
    }

    renderSummary(series) {
        const {daily, stat, metricType, unit} = series, vals = daily.map(item => item.value), mean = AstraStatisticalAnalysis.mean(vals), median = AstraStatisticalAnalysis.median(vals), sd = AstraStatisticalAnalysis.sampleStd(vals), latest = daily.at(-1), previous = daily.at(-2);
        const delta = previous ? latest.value - previous.value : null, pct = previous && previous.value !== 0 ? delta / Math.abs(previous.value) * 100 : null;
        const baseline = stat.sufficient ? stat.baselineValues : vals;
        const baselineMean = AstraStatisticalAnalysis.mean(baseline), baselineMedian = AstraStatisticalAnalysis.median(baseline), baselineSd = AstraStatisticalAnalysis.sampleStd(baseline);
        const deviation = baselineSd > 0 ? (latest.value - baselineMean) / baselineSd : null;
        const events = this.events.filter(event => event.key === series.key && event.category === "Statistical Signal");
        document.getElementById("metricSummary").innerHTML = `<p><strong>${this.escape(ASTRA_METRIC_LABELS[metricType] || metricType)}</strong> · ${this.escape(unit)} · ${this.sourceLabel}</p><p>${daily.length} valid days · ${series.points.length} measurements · last day: ${this.escape(latest.day)} (${latest.value.toFixed(3)} ${this.escape(unit)})</p><p>Change from previous day: ${delta == null ? "N/A" : `${delta > 0 ? "+" : ""}${delta.toFixed(3)} ${this.escape(unit)}${pct == null ? "" : ` (${pct.toFixed(1)}%)`}`}</p><p>Deviation from baseline: ${deviation == null ? "N/A" : `${deviation.toFixed(2)}σ`} · statistical signals: ${events.length}</p><p class="subtle">${stat.sufficient ? "Fixed baseline: first 20 valid days in the range; statistical monitoring begins afterward." : `Insufficient data: ${ASTRA_MIN_TOTAL} days required, ${daily.length} available.`}</p>`;
        document.getElementById("baselineGrid").innerHTML = `<div class="stat"><small>Personal Baseline · mean</small><strong>${baselineMean?.toFixed(3) ?? "N/A"} ${this.escape(unit)}</strong><small>${stat.sufficient ? "20 frozen reference days" : `${baseline.length} days, descriptive baseline`}</small></div><div class="stat"><small>Personal Baseline · median</small><strong>${baselineMedian?.toFixed(3) ?? "N/A"} ${this.escape(unit)}</strong></div><div class="stat"><small>Personal Baseline · sample SD</small><strong>${baselineSd?.toFixed(3) ?? "N/A"} ${this.escape(unit)}</strong></div><div class="stat"><small>Descriptive · full range</small><strong>mean ${mean?.toFixed(3) ?? "N/A"} · median ${median?.toFixed(3) ?? "N/A"}</strong><small>SD ${sd?.toFixed(3) ?? "N/A"}</small></div><div class="stat"><small>Medical Reference Range</small><strong>Not configured</strong><small>Medical thresholds are not fabricated.</small></div><div class="stat"><small>Statistical Control Limits</small><strong>${stat.sufficient ? `${(stat.center - 3 * stat.sigma).toFixed(2)} – ${(stat.center + 3 * stat.sigma).toFixed(2)}` : "Insufficient Data"}</strong><small>Personal baseline ±3σ; not a medical safety threshold.</small></div>`;
        const methodStatus = stat.sufficient && ASTRA_CONTINUOUS_METRICS.has(metricType)
            ? "Shewhart ±3σ · Nelson 1–8 · Western Electric 1–4 · EWMA λ=0.2 / 3σ · CUSUM k=0.5σ, h=5σ. Nelson/WE enabled after 20 baseline + 15 evaluated points; continuous variables only."
            : !ASTRA_CONTINUOUS_METRICS.has(metricType) ? "SPC/Nelson/Western Electric/EWMA/CUSUM inactive: ordinal metric or unsuitable for Gaussian limits. Descriptive baseline and trend remain available." : `Insufficient Data for Statistical Analysis · ${ASTRA_MIN_BASELINE} baseline days + at least 15 evaluated days required (${ASTRA_MIN_TOTAL} total).`;
        document.getElementById("methodsStatus").innerHTML = `<p>${methodStatus}</p><p>EWMA: weight λ=0.2 for recent data; limits account for warm-up. CUSUM: two-sided standardized accumulation. Moving averages: 3, 7, and 14 daily observations.</p><p><strong>Neutral guidance:</strong> verify the timestamp, unit, and measurement context before interpreting a signal. A statistical signal is not an emergency or a diagnosis.</p>`;
    }

    renderChart(series) {
        if (typeof Chart === "undefined") return;
        this.clearChart();
        const canvas = document.getElementById("analysisChart"), {daily, stat} = series, labels = daily.map(item => item.day), values = daily.map(item => item.value), {center, sigma, baselineCount, sufficient} = stat;
        const controls = sufficient && ASTRA_CONTINUOUS_METRICS.has(series.metricType);
        const eventPoints = new Set(this.events.filter(event => event.key === series.key && event.category === "Statistical Signal").flatMap(event => event.indices || []));
        const monitor = values.slice(baselineCount), ewma = controls ? AstraStatisticalAnalysis.ewma(monitor, center, sigma) : [], cusum = controls ? AstraStatisticalAnalysis.cusum(monitor, center, sigma) : [];
        const ewmaLine = values.map((_, index) => index < baselineCount ? null : ewma[index - baselineCount]?.value ?? null);
        const ewmaUpper = values.map((_, index) => index < baselineCount ? null : ewma[index - baselineCount]?.upper ?? null);
        const ewmaLower = values.map((_, index) => index < baselineCount ? null : ewma[index - baselineCount]?.lower ?? null);
        const data = [{label: `${ASTRA_METRIC_LABELS[series.metricType] || series.metricType} · daily median`, data: values, borderColor: "#00f0ff", backgroundColor: values.map((_, index) => eventPoints.has(index) ? "#ef4444" : "#00f0ff"), pointRadius: values.map((_, index) => eventPoints.has(index) ? 6 : 3), pointHoverRadius: 8, tension: 0, spanGaps: false}];
        if (controls) {
            const line = val => values.map(() => val);
            data.push({label: "Personal baseline (mean)", data: line(center), borderColor: "#f59e0b", borderDash: [6, 4], pointRadius: 0, borderWidth: 2});
            data.push({label: "UCL/LCL ±3σ", data: line(center + 3 * sigma), borderColor: "#ef4444", borderDash: [3, 3], pointRadius: 0, fill: false});
            data.push({label: "LCL · ±3σ", data: line(center - 3 * sigma), borderColor: "#ef4444", borderDash: [3, 3], pointRadius: 0, fill: "-1", backgroundColor: "rgba(239,68,68,.035)"});
            data.push({label: "Zone ±2σ", data: line(center + 2 * sigma), borderColor: "rgba(245,158,11,.55)", borderDash: [2, 5], pointRadius: 0});
            data.push({label: "Zone ±1σ", data: line(center + sigma), borderColor: "rgba(148,163,184,.45)", borderDash: [2, 5], pointRadius: 0});
            data.push({label: "−1σ", data: line(center - sigma), borderColor: "rgba(148,163,184,.45)", borderDash: [2, 5], pointRadius: 0});
            data.push({label: "−2σ", data: line(center - 2 * sigma), borderColor: "rgba(245,158,11,.55)", borderDash: [2, 5], pointRadius: 0});
            data.push({label: "EWMA λ=0.2", data: ewmaLine, borderColor: "#a78bfa", borderWidth: 2, pointRadius: 0, tension: .2});
            data.push({label: "EWMA UCL/LCL · dynamic", data: ewmaUpper, borderColor: "rgba(167,139,250,.55)", borderDash: [2, 4], pointRadius: 0, borderWidth: 1});
            data.push({label: "EWMA LCL · dynamic", data: ewmaLower, borderColor: "rgba(167,139,250,.55)", borderDash: [2, 4], pointRadius: 0, borderWidth: 1});
        }
        [3, 7, 14].forEach(window => { if (values.length >= window) data.push({label: `Moving average · ${window}`, data: AstraStatisticalAnalysis.movingAverage(values, window), borderColor: window === 3 ? "#34d399" : window === 7 ? "#fb923c" : "#f472b6", pointRadius: 0, borderWidth: 1.5, tension: .15}); });
        this.chart = new Chart(canvas, {type: "line", data: {labels, datasets: data}, options: {responsive: true, maintainAspectRatio: false, interaction: {mode: "nearest", intersect: true}, onClick: (_, elements) => { if (!elements.length) return; const index = elements[0].index; const matching = this.events.filter(event => event.key === series.key && event.indices?.includes(index)); if (matching.length) this.showPointDetails(matching); }, plugins: {legend: {labels: {color: "#e2e8f0", usePointStyle: true}}, tooltip: {callbacks: {afterBody: items => { const index = items[0]?.dataIndex; const match = this.events.filter(event => event.key === series.key && event.indices?.includes(index)); return match.map(event => `${event.method} · ${event.rule}: ${event.explanation}`); }}}}, scales: {x: {ticks: {color: "#8892b0", maxTicksLimit: 12}, grid: {color: "#233554"}}, y: {title: {display: true, text: series.unit, color: "#8892b0"}, ticks: {color: "#8892b0"}, grid: {color: "#233554"}}}}});
        if (controls) this.cusumChart = new Chart(document.getElementById("cusumChart"), {type: "line", data: {labels: daily.slice(baselineCount).map(item => item.day), datasets: [{label: "CUSUM +", data: cusum.map(point => point.positive), borderColor: "#fb923c", pointRadius: 0, tension: .15}, {label: "CUSUM −", data: cusum.map(point => point.negative), borderColor: "#60a5fa", pointRadius: 0, tension: .15}, {label: "Decision interval h=5σ", data: monitor.map(() => 5), borderColor: "#ef4444", borderDash: [4, 4], pointRadius: 0} ]}, options: {responsive: true, maintainAspectRatio: false, interaction: {mode: "index", intersect: false}, plugins: {legend: {labels: {color: "#e2e8f0"}}, title: {display: true, text: "CUSUM · cumulative standardized deviations (k=0.5σ, h=5σ)", color: "#e2e8f0"}}, scales: {x: {ticks: {color: "#8892b0", maxTicksLimit: 10}, grid: {color: "#233554"}}, y: {ticks: {color: "#8892b0"}, grid: {color: "#233554"}}}}});
    }

    clearChart() { if (this.chart) { this.chart.destroy(); this.chart = null; } if (this.cusumChart) { this.cusumChart.destroy(); this.cusumChart = null; } }
    showPointDetails(events) { const first = events[0]; document.getElementById("metricSummary").innerHTML = events.map(event => `<p><strong>${this.escape(event.method)} · ${this.escape(event.rule)}</strong> · ${this.escape(event.timestamp)} · ${event.observedValue} ${this.escape(event.unit)}</p><p>${this.escape(event.explanation)}</p><p>${this.escape(event.recommendation)}</p>`).join(""); document.getElementById("metricSummary").scrollIntoView({behavior: "smooth", block: "nearest"}); }

    renderEvents() {
        const methodFilter = document.getElementById("eventMethodFilter"), methods = [...new Set(this.events.flatMap(event => event.methods || [event.method]).filter(Boolean))].sort(), previousMethod = methodFilter.value;
        methodFilter.innerHTML = `<option value="all">All methods</option>${methods.map(method => `<option value="${this.escape(method)}">${this.escape(method)}</option>`).join("")}`;
        if (methods.includes(previousMethod)) methodFilter.value = previousMethod;
        const metric = document.getElementById("eventMetricFilter").value, method = methodFilter.value, from = document.getElementById("eventFrom").value, to = document.getElementById("eventTo").value;
        const events = [...this.events].filter(event => (metric === "all" || event.key === metric) && (method === "all" || event.method === method || event.methods?.includes(method)) && (!from || !event.timestamp || event.timestamp >= from) && (!to || !event.timestamp || event.timestamp <= to)).sort((a, b) => String(b.timestamp || "").localeCompare(String(a.timestamp || "")));
        const container = document.getElementById("criticalEvents");
        if (!events.length) { container.innerHTML = `<div class="empty">No events in the selected filters. Source ${this.sourceLabel}. Absence of a statistical signal does not confirm medical status.</div>`; return; }
        container.innerHTML = events.map((event, index) => `<details class="event ${event.signalSeverity?.startsWith("High") ? "high" : ""}"><summary>${this.escape(event.timestamp || "Selected period")} · ${this.escape(ASTRA_METRIC_LABELS[event.metricType] || event.metricType || "Data quality")} · ${this.escape(event.method)} ${this.escape(event.rule)}</summary><p><span class="tag">${this.escape(event.category)}</span><span class="tag">${this.escape(event.signalSeverity || "N/A")}</span><span class="tag">${this.escape(event.source)}</span></p><p>Value ${event.observedValue == null ? "N/A" : `${Number(event.observedValue).toFixed(3)} ${this.escape(event.unit)}`} · baseline deviation ${event.deviation == null ? "N/A" : `${event.deviation.toFixed(2)}σ`} · period ${this.escape(event.periodStart || event.timestamp || "N/A")} – ${this.escape(event.periodEnd || event.timestamp || "N/A")}</p><p>${this.escape(event.explanation)}</p><p><strong>Verification:</strong> ${this.escape(event.recommendation || "Verify the measurement and approved procedure.")}</p></details>`).join("");
    }

    renderTrends() {
        const container = document.getElementById("trendCards");
        if (!this.dailySeries.length) { container.innerHTML = `<div class="empty">Insufficient Data for Statistical Analysis.</div>`; return; }
        container.innerHTML = this.dailySeries.map(series => {
            const values = series.daily.map(point => point.value), latest = values.at(-1), first = values[0], delta = latest - first, pct = first === 0 ? null : delta / Math.abs(first) * 100, days = Math.max(1, (Date.parse(`${series.daily.at(-1).day}T00:00:00Z`) - Date.parse(`${series.daily[0].day}T00:00:00Z`)) / 86400000), perWeek = delta / days * 7, direction = delta > 0 ? "ascending" : delta < 0 ? "descending" : "stable";
            const directionLabel = direction === "ascending" ? "increasing" : direction === "descending" ? "decreasing" : "stable";
            return `<div class="stat"><strong>${this.escape(ASTRA_METRIC_LABELS[series.metricType] || series.metricType)}</strong><small>${values.length} daily medians · ${this.sourceLabel}</small><p>Total change: ${delta > 0 ? "+" : ""}${delta.toFixed(3)} ${this.escape(series.unit)} (${pct == null ? "N/A" : `${pct.toFixed(1)}%`})</p><p>Average rate: ${perWeek > 0 ? "+" : ""}${perWeek.toFixed(3)} ${this.escape(series.unit)}/week · ${directionLabel}</p><p>Moving averages · 3 days: ${AstraStatisticalAnalysis.movingAverage(values, 3).at(-1)?.toFixed(2) ?? "N/A"} · 7 days: ${AstraStatisticalAnalysis.movingAverage(values, 7).at(-1)?.toFixed(2) ?? "N/A"} · 14 days: ${AstraStatisticalAnalysis.movingAverage(values, 14).at(-1)?.toFixed(2) ?? "N/A"}</p></div>`;
        }).join("");
    }

    renderCorrelations() {
        const pairs = [["HEART_RATE", "SLEEP_DURATION"], ["SLEEP_QUALITY", "STRESS_LEVEL"], ["STRESS_LEVEL", "HEART_RATE"], ["SLEEP_DURATION", "HEART_RATE"]];
        const uniquePairs = new Set(), cards = [];
        pairs.forEach(([left, right]) => {
            const key = [left, right].sort().join("|"); if (uniquePairs.has(key)) return; uniquePairs.add(key);
            const a = this.dailySeries.find(series => series.metricType === left), b = this.dailySeries.find(series => series.metricType === right);
            const dayA = new Map((a?.daily || []).map(point => [point.day, point.value])), dayB = new Map((b?.daily || []).map(point => [point.day, point.value]));
            const days = [...dayA.keys()].filter(day => dayB.has(day)).sort(), x = days.map(day => dayA.get(day)), y = days.map(day => dayB.get(day));
            const label = `${ASTRA_METRIC_LABELS[left]} and ${ASTRA_METRIC_LABELS[right]}`;
            if (days.length < 10) cards.push(`<div class="stat"><strong>${this.escape(label)}</strong><p>Insufficient data · ${days.length}/10 synchronized days.</p></div>`);
            else { const rho = AstraStatisticalAnalysis.correlation(AstraStatisticalAnalysis.rank(x), AstraStatisticalAnalysis.rank(y)); const strength = Math.abs(rho) < .3 ? "weak" : Math.abs(rho) < .6 ? "moderate" : "strong"; cards.push(`<div class="stat"><strong>${this.escape(label)}</strong><p>Spearman ρ=${rho.toFixed(2)} · ${strength}, ${rho >= 0 ? "positive" : "negative"} association · n=${days.length} days.</p><small>Daily medians; association does not prove causation.</small></div>`); }
        });
        document.getElementById("correlationResults").innerHTML = cards.join("");
        this.renderCorrelationChart();
    }

    renderCorrelationChart() {
        if (this.correlationChart) { this.correlationChart.destroy(); this.correlationChart = null; }
        if (typeof Chart === "undefined") return;
        const pair = document.getElementById("correlationPairSelect").value.split("|"), [leftType, rightType] = pair;
        const a = this.dailySeries.find(series => series.metricType === leftType), b = this.dailySeries.find(series => series.metricType === rightType);
        const dayA = new Map((a?.daily || []).map(point => [point.day, point.value])), dayB = new Map((b?.daily || []).map(point => [point.day, point.value]));
        const points = [...dayA.keys()].filter(day => dayB.has(day)).sort().map(day => ({x: dayA.get(day), y: dayB.get(day), day}));
        const canvas = document.getElementById("correlationChart"), note = document.getElementById("correlationNoData");
        if (!a || !b || points.length < 10) { canvas.hidden = true; note.hidden = false; note.textContent = `Insufficient Data for Statistical Analysis · ${points.length}/10 common days for the selected chart.`; return; }
        canvas.hidden = false; note.hidden = true;
        this.correlationChart = new Chart(canvas, {type: "scatter", data: {datasets: [{label: `${ASTRA_METRIC_LABELS[leftType]} vs ${ASTRA_METRIC_LABELS[rightType]} · n=${points.length}`, data: points, backgroundColor: "#00f0ff", borderColor: "#00f0ff", pointRadius: 5}]}, options: {responsive: true, maintainAspectRatio: false, plugins: {legend: {labels: {color: "#e2e8f0"}}, tooltip: {callbacks: {label: context => `${context.raw.day}: ${context.raw.x} ${a.unit} / ${context.raw.y} ${b.unit}`}}}, scales: {x: {title: {display: true, text: `${ASTRA_METRIC_LABELS[leftType]} (${a.unit})`, color: "#8892b0"}, ticks: {color: "#8892b0"}, grid: {color: "#233554"}}, y: {title: {display: true, text: `${ASTRA_METRIC_LABELS[rightType]} (${b.unit})`, color: "#8892b0"}, ticks: {color: "#8892b0"}, grid: {color: "#233554"}}}}});
    }

    renderPatterns() {
        const container = document.getElementById("backendPatterns");
        if (!this.backendPatterns.length) { container.innerHTML = `<div class="empty">The backend reported no patterns in the configured periods or returned zero results. Backend patterns use a 30-day baseline and a recent 7-day window with configured minimums; they are not diagnoses.</div>`; return; }
        container.innerHTML = this.backendPatterns.map(pattern => `<div class="stat"><strong>${this.escape(pattern.patternType || "Health pattern")}${pattern.metricType ? ` · ${this.escape(ASTRA_METRIC_LABELS[pattern.metricType] || pattern.metricType)}` : ""}</strong><p>${this.escape(pattern.description || "")}</p><small>${this.escape(pattern.dataSufficiency || "")} · baseline n=${pattern.baselineSampleCount ?? "N/A"} · recent n=${pattern.recentSampleCount ?? "N/A"}</small><p>${pattern.baselineValue ?? "N/A"} → ${pattern.recentAverage ?? "N/A"} ${this.escape(pattern.unit || "")}</p><span class="tag">${this.sourceLabel}</span></div>`).join("");
    }

    renderTimeline() {
        const container = document.getElementById("healthTimeline");
        if (!this.timeline.length) { container.innerHTML = `<div class="empty">No backend events in the selected period.</div>`; return; }
        container.innerHTML = [...this.timeline].sort((a, b) => String(b.timestamp || "").localeCompare(String(a.timestamp || ""))).map(item => {
            const metrics = (item.metrics || []).map(metric => `${metric.metricType}: ${metric.value} ${metric.unit}`).join(" · ");
            const alert = item.alert ? ` · Medical alert ${item.alert.severity || ""}: ${item.alert.title || ""} ${item.alert.description || ""}` : "";
            return `<div class="event"><strong>${this.escape(item.timestamp || "")}</strong> · ${this.escape(item.eventType || item.checkInType || "Event")}<p>${this.escape(metrics || "No metrics included")}${this.escape(alert)}</p><span class="tag">${this.sourceLabel} · backend timeline</span></div>`;
        }).join("");
    }

    renderQuality() {
        const q = this.quality || {invalid: 0, duplicates: 0, missingUnit: 0, gaps: 0, mixedSources: 0}, list = [];
        list.push(`<li>${q.invalid} rows ignored due to invalid value/timestamp/metric; ${q.missingUnit} without unit; ${q.duplicates} type+unit+timestamp duplicates removed.</li>`);
        list.push(`<li>${q.gaps} intervals with missing days detected. Missing days remain missing and are not imputed with zero.</li>`);
        list.push(`<li>${this.dailySeries.length} series are separated by metric and unit. Distinct observed sources: ${q.mixedSources || 0}. Outliers are not removed without a validated rule.</li>`);
        list.push(`<li>Aggregation: daily median to limit pseudo-replication. Fixed baseline: first ${ASTRA_MIN_BASELINE} valid days in the range; limits are not re-learned on the monitored tail.</li>`);
        list.push(`<li>SPC minimum: ${ASTRA_MIN_BASELINE} baseline days + ${ASTRA_MIN_TOTAL - ASTRA_MIN_BASELINE} monitored days. Nelson/W.E. rules are applied only to continuous variables with sufficient baseline and monitoring points.</li>`);
        list.push(`<li>Spearman correlations on synchronized days, minimum 10 pairs; measurements within a single day are not treated as independent observations. However, autocorrelation across days may persist and limits interpretation.</li>`);
        list.push(`<li>No environmental sensor fields or medical thresholds are documented in MetricType. Statistical Signal, Medical Threshold Alert, Data Quality Warning, and Environmental Alert remain distinct categories.</li>`);
        document.getElementById("qualityList").innerHTML = list.join("");
    }

    showPartialApiWarning(patternsResult, timelineResult) {
        const failures = [patternsResult.status === "rejected" ? "Health Patterns" : null, timelineResult.status === "rejected" ? "Health Timeline" : null].filter(Boolean);
        document.getElementById("overviewNote").textContent += ` Unavailable endpoints: ${failures.join(", ")}. Analysis computed from measurement history remains displayed.`;
    }
    renderLoadError(message) {
        const sourceState = document.getElementById("insightsSourceState");
        if (sourceState) { sourceState.dataset.state = "unavailable"; sourceState.querySelector("strong").textContent = "Data unavailable"; sourceState.querySelector("small").textContent = "Check backend access and connection"; }
        this.rawMetrics = []; this.dailySeries = []; this.events = []; this.backendPatterns = []; this.timeline = []; this.quality = {invalid: 0, duplicates: 0, missingUnit: 0, mixedSources: 0, gaps: 0};
        this.updateMetricOptions(); this.renderAll();
        document.getElementById("overviewGrid").innerHTML = `<div class="empty error">${this.escape(message)}</div>`;
        this.clearChart();
        if (this.correlationChart) { this.correlationChart.destroy(); this.correlationChart = null; }
    }
}
document.addEventListener("DOMContentLoaded", () => { window.healthInsightsManager = new HealthInsightsManager(); });