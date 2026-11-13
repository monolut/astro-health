class SleepManager {
    constructor() {
        this.currentAstronautId = "ast-01";
        this.chartInstance = null;
        this.currentFilter = "7d";
        this.storageKeyGamification = "astra_sleep_gamification";
        this.storageKeyLocalLogs = "astra_sleep_local_logs";
        this.init();
    }

    async init() {
        const user = window.authService?.getCurrentUser();
        let astronauts = DEMO_DATA.astronauts;

        if (window.apiService?.isApiMode) {
            try {
                astronauts = await window.apiService.getAstronauts();
                this.currentAstronautId = user?.astronautId || String(astronauts[0]?.id || "");
            } catch (e) {
                this.currentAstronautId = user?.astronautId || "ast-01";
            }
            document.getElementById("apiStatusTag").textContent = "API MODE · BACKEND SYNCED";
        } else {
            document.getElementById("apiStatusTag").textContent = "DEMO MODE · LOCAL STORAGE";
        }

        this.bindEvents();
        this.renderGamification();
        this.renderOverview();
        this.renderRecommendations();
        this.initChart();
    }

    bindEvents() {
        // Slider durata somnului
        const durationSlider = document.getElementById("sleepDurationSlider");
        const durationLabel = document.getElementById("durationValLabel");
        durationSlider.addEventListener("input", (e) => {
            durationLabel.textContent = `${e.target.value} ore`;
        });

        // Slider întreruperi
        const intSlider = document.getElementById("interruptionsSlider");
        const intLabel = document.getElementById("interruptionsValLabel");
        intSlider.addEventListener("input", (e) => {
            intLabel.textContent = `${e.target.value} treziri`;
        });

        // Selector Calitate stele/butoane
        document.querySelectorAll(".quality-btn").forEach(btn => {
            btn.addEventListener("click", (e) => {
                document.querySelectorAll(".quality-btn").forEach(b => b.classList.remove("active"));
                e.currentTarget.classList.add("active");
                document.getElementById("sleepQualityInput").value = e.currentTarget.dataset.val;
            });
        });

        // Selector Nivel oboseală
        document.querySelectorAll(".fatigue-btn").forEach(btn => {
            btn.addEventListener("click", (e) => {
                document.querySelectorAll(".fatigue-btn").forEach(b => b.classList.remove("active"));
                e.currentTarget.classList.add("active");
                document.getElementById("fatigueLevelInput").value = e.currentTarget.dataset.val;
            });
        });

        // Selector Stare de spirit (Mood Emojis)
        document.querySelectorAll(".mood-btn").forEach(btn => {
            btn.addEventListener("click", (e) => {
                document.querySelectorAll(".mood-btn").forEach(b => b.classList.remove("active"));
                e.currentTarget.classList.add("active");
            });
        });

        // Formular submit (Check-in zilnic)
        document.getElementById("sleepForm").addEventListener("submit", (e) => {
            e.preventDefault();
            this.handleSleepSubmit();
        });

        // Filtre grafic
        document.getElementById("filter7d").addEventListener("click", () => {
            this.setActiveFilter("7d");
        });
        document.getElementById("filter30d").addEventListener("click", () => {
            this.setActiveFilter("30d");
        });
        document.getElementById("filterAll").addEventListener("click", () => {
            this.setActiveFilter("all");
        });
    }

    setActiveFilter(filter) {
        this.currentFilter = filter;
        document.getElementById("filter7d").classList.toggle("active", filter === "7d");
        document.getElementById("filter30d").classList.toggle("active", filter === "30d");
        document.getElementById("filterAll").classList.toggle("active", filter === "all");
        this.initChart();
    }

    getGamificationData() {
        try {
            const data = JSON.parse(localStorage.getItem(`${this.storageKeyGamification}_${this.currentAstronautId}`));
            if (data) return data;
        } catch (e) {}
        return { xp: 120, streak: 3, level: 1, badges: ["First Night", "3-Day Consistency"] };
    }

    saveGamificationData(data) {
        localStorage.setItem(`${this.storageKeyGamification}_${this.currentAstronautId}`, JSON.stringify(data));
    }

    renderGamification() {
        const gam = this.getGamificationData();
        const nextLevelXp = gam.level * 500;
        const progressPercent = Math.min(100, Math.round((gam.xp / nextLevelXp) * 100));

        document.getElementById("xpText").textContent = `${gam.xp} XP`;
        document.getElementById("nextLevelXp").textContent = `Target Nivel: ${nextLevelXp} XP`;
        document.getElementById("xpProgressBar").style.width = `${progressPercent}%`;
        document.getElementById("sleepStreakCount").textContent = `${gam.streak} zile consecutive`;
        document.getElementById("astroLevelBadge").textContent = `Nivel ${gam.level} · ${gam.level > 1 ? 'Specialist' : 'Cadet'}`;

        const badgeContainer = document.getElementById("badgeContainer");
        const allBadges = [
            { name: "First Night", icon: "🌙" },
            { name: "3-Day Consistency", icon: "🔥" },
            { name: "Recovery Master", icon: "⭐" },
            { name: "Circadian Pro", icon: "🚀" }
        ];

        badgeContainer.innerHTML = allBadges.map(b => {
            const unlocked = gam.badges.includes(b.name);
            return `<div class="badge-item ${unlocked ? '' : 'locked'}"><span>${b.icon}</span> ${b.name}</div>`;
        }).join("");
    }

    async handleSleepSubmit() {
        const duration = parseFloat(document.getElementById("sleepDurationSlider").value);
        const quality = parseInt(document.getElementById("sleepQualityInput").value);
        const fatigue = document.getElementById("fatigueLevelInput").value;
        const interruptions = parseInt(document.getElementById("interruptionsSlider").value);
        const activeMood = document.querySelector(".mood-btn.active")?.dataset.mood || "😊";

        // Salvare în Backend
        if (window.apiService?.isApiMode) {
            try {
                await window.apiService.saveMetric(this.currentAstronautId, "SLEEP_DURATION", duration, "h");
                await window.apiService.saveMetric(this.currentAstronautId, "SLEEP_QUALITY", quality, "score");
                await window.apiService.saveMetric(this.currentAstronautId, "FATIGUE_LEVEL", fatigue === "Low" ? 1 : (fatigue === "Moderate" ? 2 : (fatigue === "High" ? 3 : 4)), "level");
            } catch (error) {
                console.warn("[ASTRA Sleep] Eroare salvare backend API, utilizăm fallback local:", error);
            }
        }

        // Salvare locală suplimentară
        const localLogs = JSON.parse(localStorage.getItem(`${this.storageKeyLocalLogs}_${this.currentAstronautId}`) || "[]");
        localLogs.unshift({
            duration, quality, fatigue, interruptions, mood: activeMood, date: new Date().toISOString()
        });
        localStorage.setItem(`${this.storageKeyLocalLogs}_${this.currentAstronautId}`, JSON.stringify(localLogs));

        // Gamification XP & Streak
        const gam = this.getGamificationData();
        gam.xp += 50;
        gam.streak += 1;
        if (gam.xp >= gam.level * 500) {
            gam.level += 1;
            alert(`🎉 Felicitări! Ai avansat la Nivelul ${gam.level} de Recuperare Spațială!`);
        }
        if (gam.streak >= 7 && !gam.badges.includes("Recovery Master")) {
            gam.badges.push("Recovery Master");
        }
        this.saveGamificationData(gam);

        alert("✅ Check-in de somn înregistrat cu succes! Ai câștigat +50 XP.");
        this.renderOverview();
        this.renderRecommendations();
        this.renderGamification();
        this.initChart();
    }

    getLocalLogs() {
        try {
            return JSON.parse(localStorage.getItem(`${this.storageKeyLocalLogs}_${this.currentAstronautId}`)) || [];
        } catch (e) {
            return [];
        }
    }

    renderOverview() {
        const logs = this.getLocalLogs();
        const lastLog = logs[0] || { duration: 7.5, quality: 5, interruptions: 1 };
        const score = Math.min(100, Math.round((lastLog.duration / 8) * 85 + (lastLog.quality * 3)));
        const recoveryStatus = score >= 80 ? "Optimală 🟢" : (score >= 60 ? "Moderată 🟡" : "Deficitară 🔴");
        const cardClass = score >= 80 ? "success" : (score >= 60 ? "" : "warning");

        const grid = document.getElementById("sleepOverviewGrid");
        grid.innerHTML = `
            <div class="sleep-metric-card ${cardClass}">
                <div class="metric-icon-title"><span>Sleep Score</span> <span>📊</span></div>
                <div class="metric-big-val">${score} / 100</div>
                <div style="font-size:0.7rem; color:var(--text-muted);">Calculat din durată & calitate</div>
            </div>
            <div class="sleep-metric-card success">
                <div class="metric-icon-title"><span>Durată Sesiune</span> <span>🌙</span></div>
                <div class="metric-big-val">${lastLog.duration} ore</div>
                <div style="font-size:0.7rem; color:var(--text-muted);">Ultimele 24 de ore</div>
            </div>
            <div class="sleep-metric-card">
                <div class="metric-icon-title"><span>Obiectiv Zilnic</span> <span>🎯</span></div>
                <div class="metric-big-val">7.5 - 8.5 h</div>
                <div style="font-size:0.7rem; color:var(--text-muted);">Standard NASA HRP</div>
            </div>
            <div class="sleep-metric-card ${cardClass}">
                <div class="metric-icon-title"><span>Status Recuperare</span> <span>⚡</span></div>
                <div class="metric-big-val" style="font-size:1.4rem;">${recoveryStatus}</div>
                <div style="font-size:0.7rem; color:var(--text-muted);">Gata pentru misiune EVA</div>
            </div>
        `;
    }

    renderRecommendations() {
        const logs = this.getLocalLogs();
        const lastLog = logs[0] || { duration: 7.5, interruptions: 1 };
        const container = document.getElementById("recommendationsContainer");

        let recs = [
            {
                title: "Igiena Circadiană în Izolare",
                text: "Expunerea la lumină albastră intensă cu 2 ore înainte de culcare poate suprima secreția de melatonină în habitat.",
                why: "Context misjoniar Artemis: Lipsa ciclului natural zi/noapte pe orbită necesită reglaj artificial.",
                action: "Redu intensitatea ecranelor și activează modul de night-shift pe panourile de control."
            }
        ];

        if (lastLog.duration < 7) {
            recs.unshift({
                title: "Dificit de Somn Detectat",
                text: `Ai înregistrat doar ${lastLog.duration} ore. Performanța cognitivă poate scădea cu până la 15%.`,
                why: "Oboseala acută afectează timpii de reacție în caz de urgență în habitat.",
                action: "Programează o sesiune de micro-somn (power nap) de 20 minute după perioada de prânz."
            });
        }
        if (lastLog.interruptions > 2) {
            recs.unshift({
                title: "Perturbare Mediu Nocturn",
                text: `S-au raportat ${lastLog.interruptions} treziri nocturne.`,
                why: "Zgomotul ambiental al sistemelor de suport vital (ECLSS) poate fragmenta somnul REM.",
                action: "Verifică etanșarea căștilor de izolare fonică și statusul ventilatoarelor din cabină."
            });
        }

        container.innerHTML = recs.map(r => `
            <div style="background:var(--bg-card); border:1px solid var(--border-color); padding:12px 15px; border-radius:6px;">
                <div style="font-weight:700; color:var(--accent-cyan); font-size:0.85rem; margin-bottom:4px;">📌 ${r.title}</div>
                <div style="font-size:0.8rem; color:var(--text-main); margin-bottom:4px;">${r.text}</div>
                <div style="font-size:0.75rem; color:var(--text-muted); margin-bottom:6px;"><strong>Motiv:</strong> ${r.why}</div>
                <div style="font-size:0.75rem; color:var(--accent-green); background:rgba(16,185,129,0.08); padding:4px 8px; border-radius:4px;"><strong>Acțiune Recomandată:</strong> ${r.action}</div>
            </div>
        `).join("");
    }

    initChart() {
        const ctx = document.getElementById("sleepAnalyticsChart")?.getContext("2d");
        if (!ctx || typeof Chart === "undefined") return;
        if (this.chartInstance) this.chartInstance.destroy();

        const logs = this.getLocalLogs().reverse(); // Ordine cronologică vechi -> noi
        let labels = [];
        let dataDuration = [];
        let dataQuality = [];

        if (this.currentFilter === "all") {
            if (logs.length === 0) {
                labels = ["Nicio înregistrare"];
                dataDuration = [0];
                dataQuality = [0];
            } else {
                labels = logs.map((_, index) => `Ses. ${index + 1}`);
                dataDuration = logs.map(l => l.duration);
                dataQuality = logs.map(l => l.quality * 20);
            }
        } else {
            const count = this.currentFilter === "7d" ? 7 : 14;
            labels = Array.from({length: count}, (_, i) => `Ziua -${count - i}`);

            dataDuration = labels.map((_, i) => {
                const l = logs[logs.length - (count - i)];
                return l ? l.duration : (7 + Math.sin(i)*0.8);
            });

            dataQuality = labels.map((_, i) => {
                const l = logs[logs.length - (count - i)];
                return l ? l.quality * 20 : (75 + Math.cos(i)*10);
            });
        }

        this.chartInstance = new Chart(ctx, {
            type: "line",
            data: {
                labels: labels,
                datasets: [
                    { label: "Durată Somn (ore)", data: dataDuration, borderColor: "#00f0ff", backgroundColor: "rgba(0,240,255,0.1)", tension: 0.3, yAxisID: 'y' },
                    { label: "Calitate Perceptuală (%)", data: dataQuality, borderColor: "#10b981", backgroundColor: "rgba(16,185,129,0.1)", tension: 0.3, yAxisID: 'y1' }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    x: { ticks: { color: "#8892b0", font: { size: 10 } }, grid: { color: "#1e293b" } },
                    y: { type: 'linear', display: true, position: 'left', min: 0, max: 12, ticks: { color: "#8892b0" }, grid: { color: "#1e293b" } },
                    y1: { type: 'linear', display: true, position: 'right', min: 0, max: 100, ticks: { color: "#10b981" }, grid: { drawOnChartArea: false } }
                },
                plugins: { legend: { labels: { color: "#e2e8f0", font: { size: 11 } } } }
            }
        });
    }
}

document.addEventListener("DOMContentLoaded", () => {
    window.sleepManager = new SleepManager();
});