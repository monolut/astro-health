class ExerciseManager {
    constructor() {
        this.chart = null;
        this.sessions = [];
        this.init();
    }

    init() {
        this.form = document.getElementById("workoutLogForm");
        this.message = document.getElementById("exerciseFormMessage");
        this.notice = document.getElementById("exerciseDataNotice");
        document.getElementById("logStartedAt").value = this.toLocalDateTimeValue(new Date());
        document.getElementById("logType").addEventListener("change", () => this.updateConditionalFields());
        document.querySelectorAll("[data-exercise-type]").forEach(link => link.addEventListener("click", () => {
            document.getElementById("logType").value = link.dataset.exerciseType;
            this.updateConditionalFields();
        }));
        this.updateConditionalFields();
        this.form.addEventListener("submit", event => {
            event.preventDefault();
            this.submitSession();
        });
        document.getElementById("filterExerciseHistory").addEventListener("click", () => this.loadHistory());
        window.addEventListener("astra:modechange", () => window.location.reload());

        if (!window.apiService?.isApiMode) {
            this.setUnavailable("Activa API Mode și autentifică-te cu un cont de astronaut pentru a folosi jurnalul persistent.");
            return;
        }
        if (window.authService?.getCurrentUser()?.role !== "ASTRONAUT") {
            this.setUnavailable("Jurnalul de exerciții este disponibil pentru conturile de astronaut.");
            return;
        }
        const selector = document.getElementById("astronautSelect");
        if (selector) selector.hidden = true;
        this.notice.textContent = "Jurnal conectat la backend. Sesiunile sunt legate de astronautul autentificat; pulsul și workload-ul rămân date de sesiune, nu se adaugă automat la măsurătorile clinice.";
        this.refresh();
    }

    setUnavailable(message) {
        this.notice.textContent = message;
        this.form.hidden = true;
        document.getElementById("dailyOverviewGrid").innerHTML = '<div class="subtle">Conectează-te pentru a încărca indicatorii reali.</div>';
        document.getElementById("workoutHistoryList").innerHTML = '<div class="subtle">Istoricul backend nu este disponibil în modul demo.</div>';
    }

    updateConditionalFields() {
        const type = document.getElementById("logType").value;
        document.querySelectorAll(".exercise-field").forEach(field => {
            const visible = field.dataset.for === type;
            field.hidden = !visible;
            if (!visible) field.querySelector("input").value = "";
        });
    }

    toLocalDateTimeValue(date) {
        const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
        return local.toISOString().slice(0, 16);
    }

    fieldValue(id) {
        const value = document.getElementById(id).value.trim();
        return value === "" ? null : value;
    }

    numberValue(id) {
        const value = this.fieldValue(id);
        return value === null ? null : Number(value);
    }

    async submitSession() {
        if (!this.form.reportValidity()) return;
        const type = document.getElementById("logType").value;
        const startedAt = new Date(document.getElementById("logStartedAt").value);
        if (Number.isNaN(startedAt.getTime())) {
            this.showMessage("Introdu o dată și oră valide.", true);
            return;
        }
        if (this.numberValue("logAverageHeartRate") && this.numberValue("logMaximumHeartRate") &&
            this.numberValue("logMaximumHeartRate") < this.numberValue("logAverageHeartRate")) {
            this.showMessage("Pulsul maxim trebuie să fie cel puțin egal cu pulsul mediu.", true);
            return;
        }
        if ((this.numberValue("logSets") === null) !== (this.numberValue("logReps") === null)) {
            this.showMessage("Completează atât numărul de seturi, cât și repetările, sau lasă ambele necompletate.", true);
            return;
        }
        const payload = {
            exerciseType: type,
            name: document.getElementById("logName").value.trim(),
            startedAt: startedAt.toISOString(),
            durationMinutes: this.numberValue("logDuration"),
            intensity: this.fieldValue("logIntensity"),
            averageHeartRate: this.numberValue("logAverageHeartRate"),
            maximumHeartRate: this.numberValue("logMaximumHeartRate"),
            distanceKm: type === "TREADMILL" ? this.numberValue("logDistance") : null,
            speedKph: type === "TREADMILL" ? this.numberValue("logSpeed") : null,
            workloadWatts: type === "CYCLE_ERGOMETER" ? this.numberValue("logWorkload") : null,
            resistanceLoadKg: type === "RESISTANCE_DEVICE" ? this.numberValue("logResistance") : null,
            setCount: type === "RESISTANCE_DEVICE" ? this.numberValue("logSets") : null,
            repetitionCount: type === "RESISTANCE_DEVICE" ? this.numberValue("logReps") : null,
            notes: this.fieldValue("logNotes")
        };
        const button = this.form.querySelector("button[type=submit]");
        button.disabled = true;
        this.showMessage("Se salvează sesiunea…");
        try {
            await window.apiService.createExerciseSession(payload);
            this.form.reset();
            document.getElementById("logStartedAt").value = this.toLocalDateTimeValue(new Date());
            this.updateConditionalFields();
            this.showMessage("Sesiunea a fost salvată.");
            await this.refresh();
        } catch (error) {
            this.showMessage(error.message || "Sesiunea nu a putut fi salvată.", true);
        } finally {
            button.disabled = false;
        }
    }

    showMessage(message, isError = false) {
        this.message.textContent = message;
        this.message.style.color = isError ? "var(--accent-red, #ef4444)" : "var(--text-muted)";
    }

    async refresh() {
        this.notice.textContent = "Se încarcă jurnalul de exerciții din backend…";
        try {
            const [statistics, sessions] = await Promise.all([
                window.apiService.getExerciseStatistics(),
                window.apiService.getExerciseSessions()
            ]);
            this.sessions = sessions || [];
            this.renderStatistics(statistics);
            this.renderChart();
            this.renderHistory(this.sessions);
            this.notice.textContent = "Date reale din backend. Sumarul pe zi folosește ziua UTC; nu sunt afișate obiective medicale sau scoruri de fitness.";
        } catch (error) {
            this.notice.textContent = error.message || "Nu s-a putut încărca jurnalul. Verifică conexiunea și încearcă din nou.";
            document.getElementById("workoutHistoryList").innerHTML = '<div class="subtle">Istoricul nu este disponibil.</div>';
        }
    }

    renderStatistics(stats) {
        const items = [
            ["Sesiuni înregistrate azi · UTC", `${stats.todaySessionCount ?? 0} sesiuni`],
            ["Timp înregistrat azi · UTC", `${stats.todayDurationMinutes ?? 0} min`],
            ["Total în ultimele 7 zile", `${stats.sevenDayDurationMinutes ?? 0} min · ${stats.sevenDaySessionCount ?? 0} sesiuni`],
            ["Cardio / rezistență · 7 zile", `${stats.sevenDayCardioMinutes ?? 0} / ${stats.sevenDayResistanceMinutes ?? 0} min`]
        ];
        document.getElementById("dailyOverviewGrid").replaceChildren(...items.map(([label, value]) => {
            const card = document.createElement("div");
            card.className = "metric-card";
            const title = document.createElement("div");
            title.className = "metric-title";
            title.textContent = label;
            const metric = document.createElement("div");
            metric.className = "metric-val";
            metric.textContent = value;
            card.append(title, metric);
            return card;
        }));
    }

    renderChart() {
        const canvas = document.getElementById("trainingHistoryChart");
        const empty = document.getElementById("exerciseChartEmpty");
        if (this.chart) this.chart.destroy();
        const week = [];
        const today = new Date();
        for (let offset = 6; offset >= 0; offset--) {
            const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - offset));
            const key = date.toISOString().slice(0, 10);
            const sessions = this.sessions.filter(item => new Date(item.startedAt).toISOString().slice(0, 10) === key);
            const minutes = type => sessions.filter(item => item.exerciseType === type).reduce((sum, item) => sum + item.durationMinutes, 0);
            week.push({label: date.toLocaleDateString("ro-RO", {weekday: "short", day: "2-digit", timeZone: "UTC"}), cardio: minutes("TREADMILL") + minutes("CYCLE_ERGOMETER"), resistance: minutes("RESISTANCE_DEVICE"), other: minutes("OTHER")});
        }
        const hasData = week.some(day => day.cardio || day.resistance || day.other);
        canvas.hidden = !hasData || typeof Chart === "undefined";
        empty.hidden = hasData && typeof Chart !== "undefined";
        if (!hasData || typeof Chart === "undefined") return;
        this.chart = new Chart(canvas, {
            type: "bar",
            data: {
                labels: week.map(day => day.label),
                datasets: [
                    {label: "Cardio · min", data: week.map(day => day.cardio), backgroundColor: "#10b981"},
                    {label: "ARED · min", data: week.map(day => day.resistance), backgroundColor: "#00f0ff"},
                    {label: "Alte sesiuni · min", data: week.map(day => day.other), backgroundColor: "#f59e0b"}
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {x: {stacked: true, ticks: {color: "#8892b0"}, grid: {color: "#233554"}}, y: {stacked: true, beginAtZero: true, title: {display: true, text: "Minute înregistrate", color: "#8892b0"}, ticks: {color: "#8892b0"}, grid: {color: "#233554"}}},
                plugins: {legend: {labels: {color: "#e2e8f0"}}}
            }
        });
    }

    async loadHistory() {
        const fromValue = document.getElementById("historyFrom").value;
        const toValue = document.getElementById("historyTo").value;
        if (fromValue && toValue && fromValue > toValue) {
            this.showMessage("Data «De la» trebuie să fie înaintea datei «Până la».", true);
            return;
        }
        const from = fromValue ? new Date(`${fromValue}T00:00:00`).toISOString() : undefined;
        const to = toValue ? new Date(`${toValue}T23:59:59.999`).toISOString() : undefined;
        const list = document.getElementById("workoutHistoryList");
        list.textContent = "Se încarcă istoricul…";
        try {
            this.renderHistory(await window.apiService.getExerciseSessions({from, to}));
        } catch (error) {
            list.textContent = error.message || "Nu s-a putut încărca istoricul.";
        }
    }

    async renderHistory(sessions) {
        const container = document.getElementById("workoutHistoryList");
        if (!sessions.length) {
            container.innerHTML = '<div class="subtle">Nu există sesiuni înregistrate pentru perioada selectată.</div>';
            return;
        }
        const labels = {TREADMILL: "Treadmill · T2 / COLBERT", CYCLE_ERGOMETER: "Cicluergometru · CEVIS", RESISTANCE_DEVICE: "Rezistență · ARED", OTHER: "Alt exercițiu"};
        const intensities = {LOW: "scăzut", MODERATE: "moderat", HIGH: "ridicat"};
        container.replaceChildren(...sessions.map(session => {
            const row = document.createElement("details");
            row.className = "workout-row";
            const summary = document.createElement("summary");
            summary.style.cssText = "display:flex;justify-content:space-between;gap:12px;cursor:pointer";
            const title = document.createElement("strong");
            title.textContent = `${labels[session.exerciseType] || session.exerciseType} · ${session.name}`;
            const duration = document.createElement("span");
            duration.style.cssText = "font-weight:bold;color:var(--accent-cyan);white-space:nowrap";
            duration.textContent = `${session.durationMinutes} min`;
            summary.append(title, duration);
            const details = document.createElement("div");
            details.className = "subtle";
            details.style.marginTop = "8px";
            const parts = [
                new Date(session.startedAt).toLocaleString("ro-RO"),
                session.intensity ? `Efort raportat: ${intensities[session.intensity] || session.intensity.toLowerCase()}` : null,
                session.averageHeartRate != null ? `Puls mediu: ${session.averageHeartRate} bpm` : null,
                session.maximumHeartRate != null ? `Puls maxim: ${session.maximumHeartRate} bpm` : null,
                session.distanceKm != null ? `Distanță: ${session.distanceKm} km` : null,
                session.speedKph != null ? `Viteză: ${session.speedKph} km/h` : null,
                session.workloadWatts != null ? `Workload: ${session.workloadWatts} W` : null,
                session.resistanceLoadKg != null ? `Încărcare raportată: ${session.resistanceLoadKg} kg` : null,
                session.setCount != null ? `${session.setCount} seturi × ${session.repetitionCount} repetări` : null,
                session.notes || null
            ].filter(Boolean);
            details.textContent = parts.join(" · ");
            row.append(summary, details);
            return row;
        }));
    }
}

document.addEventListener("DOMContentLoaded", () => {
    window.exerciseManager = new ExerciseManager();
});
