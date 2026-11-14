class SelfAssessmentManager {
    constructor() {
        this.currentAstronautId = "ast-01";
        this.explicitMetricSelections = new Set();
        this.todayCheckIns = [];
        this.currentStep = 0;
        this.notifiedWindows = new Set();

        // Intervale orare obligatorii pentru fiecare astronaut
        this.scheduleConfig = [
            { type: "MORNING", label: "Morning Check-in", startHour: 6, endHour: 10 },
            { type: "AFTERNOON", label: "Afternoon Check-in", startHour: 12, endHour: 16 },
            { type: "EVENING", label: "Evening Check-in", startHour: 18, endHour: 22 }
        ];

        this.init();
    }

    async init() {
        const user = window.authService?.getCurrentUser();
        if (window.apiService?.isApiMode) {
            if (user?.role !== "ASTRONAUT" || !user?.astronautId) {
                const form = document.getElementById("selfAssessmentForm");
                if (form) form.innerHTML = '<p role="status">Check-in-urile sunt disponibile conturilor de astronaut.</p>';
                return;
            }
            this.currentAstronautId = user.astronautId;
            this.configureBackendCheckins();
        }

        const astronauts = window.apiService?.isApiMode
            ? [{ id: this.currentAstronautId, name: user.fullName, role: "Astronaut" }]
            : DEMO_DATA.astronauts;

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
                this.closeWizard();
                this.refreshAll();
            });
        }

        this.setupWizardNavigation();
        this.setupNotificationsButton();

        document.querySelectorAll("input[name='symptom']").forEach(cb => {
            cb.addEventListener("change", () => this.checkEmergencySymptoms());
        });

        ["inputSleepQuality", "inputFatigue", "inputMood", "inputStress", "inputMotivation"].forEach(id => {
            const field = document.getElementById(id);
            ["change", "pointerdown", "keydown"].forEach(eventName =>
                field?.addEventListener(eventName, () => this.explicitMetricSelections.add(id))
            );
        });

        const historyTitle = document.getElementById("assessmentHistoryTitle");
        if (historyTitle) {
            historyTitle.textContent = window.apiService?.isApiMode
                ? "Istoric măsurători confirmate de backend"
                : "Istoric Evaluări Salvate Local";
        }

        const form = document.getElementById("selfAssessmentForm");
        if (form) {
            form.addEventListener("submit", (e) => {
                e.preventDefault();
                this.handleSubmitAssessment();
            });
        }

        document.getElementById("backToAssessmentListBtn")?.addEventListener("click", () => {
            document.getElementById("assessmentSummaryContainer").style.display = "none";
        });

        await this.refreshAll();

        // Verifică intervalele și alertele la fiecare 15 secunde
        setInterval(() => this.evaluateScheduleAndAlerts(), 15000);
    }

    async refreshAll() {
        await this.loadTodayCheckIns();
        await this.renderHistory();
        this.evaluateScheduleAndAlerts();
    }

    configureBackendCheckins() {
        ["groupTemp", "groupGlucose", "groupInterruptions", "groupNotes"].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.style.display = "none";
        });
        const symptoms = document.getElementById("unsupportedSymptomsSection");
        if (symptoms) symptoms.dataset.disabledInApi = "true";
        const pill = document.getElementById("stepPillSymptoms");
        if (pill) pill.style.display = "none";
    }

    getMaxStep() {
        return window.apiService?.isApiMode ? 2 : 3;
    }

    setupWizardNavigation() {
        const nextBtn = document.getElementById("wizardNextBtn");
        const prevBtn = document.getElementById("wizardPrevBtn");
        const cancelBtn = document.getElementById("wizardCancelBtn");

        nextBtn?.addEventListener("click", () => {
            if (this.currentStep < this.getMaxStep()) {
                this.goToStep(this.currentStep + 1);
            }
        });

        prevBtn?.addEventListener("click", () => {
            if (this.currentStep > 0) {
                this.goToStep(this.currentStep - 1);
            }
        });

        cancelBtn?.addEventListener("click", () => this.closeWizard());
    }

    openWizardForSlot(slotType) {
        const checkinInput = document.getElementById("checkinType");
        const badge = document.getElementById("activeSlotBadge");
        if (checkinInput) checkinInput.value = slotType;
        if (badge) badge.textContent = slotType;

        document.getElementById("assessmentSummaryContainer").style.display = "none";
        document.getElementById("historyPanelBox").style.display = "none";
        document.getElementById("scheduledCheckinsPanel").style.display = "none";
        document.getElementById("assessmentFormContainer").style.display = "flex";

        this.goToStep(0);
    }

    closeWizard() {
        document.getElementById("assessmentFormContainer").style.display = "none";
        document.getElementById("historyPanelBox").style.display = "flex";
        document.getElementById("scheduledCheckinsPanel").style.display = "flex";
    }

    goToStep(stepIndex) {
        this.currentStep = stepIndex;
        const maxStep = this.getMaxStep();

        document.querySelectorAll(".wizard-step").forEach(stepEl => {
            const idx = Number(stepEl.dataset.step);
            stepEl.classList.toggle("active", idx === stepIndex);
        });

        document.querySelectorAll("#wizardStepsIndicator .step-pill").forEach(pill => {
            const idx = Number(pill.dataset.step);
            pill.classList.toggle("active", idx === stepIndex);
            pill.classList.toggle("done", idx < stepIndex);
        });

        const prevBtn = document.getElementById("wizardPrevBtn");
        const nextBtn = document.getElementById("wizardNextBtn");
        const doneBtn = document.getElementById("wizardDoneBtn");

        if (prevBtn) prevBtn.style.display = stepIndex > 0 ? "inline-block" : "none";
        if (nextBtn) nextBtn.style.display = stepIndex < maxStep ? "inline-block" : "none";
        if (doneBtn) doneBtn.style.display = stepIndex === maxStep ? "inline-block" : "none";
    }

    setupNotificationsButton() {
        const btn = document.getElementById("enableNotifBtn");
        if (!btn || !("Notification" in window)) {
            if (btn) btn.style.display = "none";
            return;
        }
        if (Notification.permission === "granted") {
            btn.textContent = "🔔 Alerte Active";
            btn.style.color = "var(--accent-green)";
        }
        btn.addEventListener("click", async () => {
            const perm = await Notification.requestPermission();
            if (perm === "granted") {
                btn.textContent = "🔔 Alerte Active";
                btn.style.color = "var(--accent-green)";
                new Notification("ASTRA Health", { body: "Notificările pentru check-in-urile zilnice sunt active." });
            }
        });
    }

    getTodayDateString() {
        const now = new Date();
        if (window.apiService?.isApiMode) return now.toISOString().slice(0, 10);
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    }

    async loadTodayCheckIns() {
        const todayStr = this.getTodayDateString();
        if (window.apiService?.isApiMode) {
            try {
                this.todayCheckIns = await window.apiService.getTodayCheckIns();
            } catch {
                this.todayCheckIns = [];
            }
        } else {
            const localAll = assessmentStorage.getAssessments(this.currentAstronautId) || [];
            this.todayCheckIns = localAll
                .filter(item => (item.date === todayStr || (item.createdAt && item.createdAt.startsWith(todayStr))) && item.checkinType)
                .map(item => ({ type: item.checkinType, submittedAt: item.createdAt }));
        }
    }

    evaluateScheduleAndAlerts() {
        const list = document.getElementById("scheduledCheckinsList");
        const msg = document.getElementById("scheduledCheckinsMessage");
        const alertBanner = document.getElementById("deadlineAlertBanner");
        const alertText = document.getElementById("deadlineAlertText");
        const quickBtn = document.getElementById("deadlineQuickStartBtn");
        if (!list) return;

        const now = new Date();
        const currentMinutes = (window.apiService?.isApiMode ? now.getUTCHours() : now.getHours()) * 60
            + (window.apiService?.isApiMode ? now.getUTCMinutes() : now.getMinutes());

        let urgentSlot = null;
        let urgentMessage = "";
        let isOverdueAlert = false;

        const cardsHtml = this.scheduleConfig.map(slot => {
            const completedEntry = this.todayCheckIns.find(c => c.type === slot.type);
            const startMin = slot.startHour * 60;
            const endMin = slot.endHour * 60;
            const minsLeft = endMin - currentMinutes;

            let cardClass = "slot-card";
            let badgeClass = "badge-upcoming";
            let badgeText = "Urmează";
            let statusDetail = `Interval: ${String(slot.startHour).padStart(2, "0")}:00 – ${String(slot.endHour).padStart(2, "0")}:00`;
            let btnText = `Începe ${slot.type}`;
            let disabled = false;

            if (completedEntry) {
                cardClass += " completed";
                badgeClass = "badge-done";
                badgeText = "✓ Completat";
                const timeFormatted = completedEntry.submittedAt
                    ? new Date(completedEntry.submittedAt).toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" })
                    : "Astăzi";
                statusDetail = `Trimis la ${timeFormatted}`;
                btnText = "✓ Check-in Finalizat";
                disabled = true;
            } else if (currentMinutes >= startMin && currentMinutes < endMin) {
                if (minsLeft <= 30) {
                    cardClass += " due-soon";
                    badgeClass = "badge-soon";
                    badgeText = `⚠️ Expiră în ${minsLeft}m`;
                    statusDetail = `Obligatoriu până la ${String(slot.endHour).padStart(2, "0")}:00!`;
                    if (!urgentSlot) {
                        urgentSlot = slot.type;
                        urgentMessage = `⏰ ATENȚIE: Mai ai doar ${minsLeft} minute până la expirarea intervalului pentru ${slot.label}!`;
                    }
                } else {
                    cardClass += " active-now";
                    badgeClass = "badge-active";
                    badgeText = "● Activ Acum";
                    statusDetail = `Disponibil până la ${String(slot.endHour).padStart(2, "0")}:00 (${Math.floor(minsLeft / 60)}h ${minsLeft % 60}m rămase)`;
                }
            } else if (currentMinutes >= endMin) {
                cardClass += " overdue";
                badgeClass = "badge-overdue";
                badgeText = "🚨 Restant";
                statusDetail = `Termen depășit (${String(slot.endHour).padStart(2, "0")}:00). Completează urgent!`;
                btnText = `Completează Restant (${slot.type})`;
                if (!urgentSlot) {
                    urgentSlot = slot.type;
                    isOverdueAlert = true;
                    urgentMessage = `🚨 RESTANȚĂ OBLIGATORIE: Check-in-ul ${slot.label} nu a fost efectuat în intervalul stabilit!`;
                }
            }

            return `
                <div class="${cardClass}">
                    <div>
                        <div class="slot-header">
                            <span class="slot-title">${slot.type}</span>
                            <span class="slot-badge ${badgeClass}">${badgeText}</span>
                        </div>
                        <div class="slot-time" style="margin-top: 6px;">${statusDetail}</div>
                    </div>
                    <button type="button" class="slot-btn checkin-select" data-type="${slot.type}" ${disabled ? "disabled" : ""}>
                        ${btnText}
                    </button>
                </div>
            `;
        }).join("");

        list.innerHTML = cardsHtml;

        const completedCount = this.scheduleConfig.filter(s => this.todayCheckIns.some(c => c.type === s.type)).length;
        if (msg) msg.textContent = `${completedCount} / 3 check-in-uri obligatorii completate astăzi`;

        // Afișare alertă deadline / restanță
        if (urgentSlot && alertBanner && alertText) {
            alertBanner.style.display = "flex";
            alertBanner.classList.toggle("overdue", isOverdueAlert);
            alertText.textContent = urgentMessage;
            if (quickBtn) {
                quickBtn.onclick = () => this.openWizardForSlot(urgentSlot);
            }

            // Notificare Browser (o singură dată per slot/zi)
            const notifKey = `${this.getTodayDateString()}-${urgentSlot}-${isOverdueAlert ? "overdue" : "soon"}`;
            if ("Notification" in window && Notification.permission === "granted" && !this.notifiedWindows.has(notifKey)) {
                this.notifiedWindows.add(notifKey);
                new Notification("ASTRA Health — Reminder Check-in", { body: urgentMessage });
            }
        } else if (alertBanner) {
            alertBanner.style.display = "none";
        }

        list.querySelectorAll(".checkin-select:not(:disabled)").forEach(btn => {
            btn.addEventListener("click", () => this.openWizardForSlot(btn.dataset.type));
        });
    }

    checkEmergencySymptoms() {
        const checked = Array.from(document.querySelectorAll("input[name='symptom']:checked")).map(cb => cb.value);
        const banner = document.getElementById("emergencyBanner");
        const hasEmergency = checked.includes("Chest discomfort") || checked.includes("Shortness of breath");
        if (banner) banner.style.display = hasEmergency ? "block" : "none";
    }

    async handleSubmitAssessment() {
        const checkinType = document.getElementById("checkinType")?.value || "MORNING";
        const todayStr = this.getTodayDateString();

        const formData = {
            date: todayStr,
            checkinType,
            vitals: {
                heartRate: document.getElementById("inputHeartRate").value || null,
                spO2: document.getElementById("inputSpO2").value || null,
                sysBP: document.getElementById("inputSysBP").value || null,
                diaBP: document.getElementById("inputDiaBP").value || null,
                temperature: document.getElementById("inputTemp").value || null,
                glucose: document.getElementById("inputGlucose").value || null
            },
            sleep: {
                hours: document.getElementById("inputSleepHours").value || null,
                quality: document.getElementById("inputSleepQuality").value,
                interruptions: document.getElementById("inputSleepInterruptions").value || 0,
                fatigue: document.getElementById("inputFatigue").value
            },
            wellbeing: {
                mood: document.getElementById("inputMood").value,
                stress: document.getElementById("inputStress").value,
                motivation: document.getElementById("inputMotivation").value,
                notes: document.getElementById("inputNotes").value || ""
            },
            symptoms: {
                severity: document.getElementById("inputSeverity").value,
                duration: document.getElementById("inputDuration").value || "",
                list: Array.from(document.querySelectorAll("input[name='symptom']:checked")).map(cb => cb.value)
            }
        };

        const evaluation = window.apiService?.isApiMode
            ? { status: `Check-in ${checkinType} transmis backend-ului`, recommendations: [] }
            : this.evaluateAssessment(formData);
        formData.status = `[${checkinType}] ${evaluation.status}`;
        formData.recommendations = evaluation.recommendations;

        let result;
        if (window.apiService?.isApiMode) {
            const metricInputs = [
                ["inputHeartRate", "HEART_RATE", "bpm"], ["inputSpO2", "SPO2", "%"],
                ["inputSysBP", "BLOOD_PRESSURE_SYSTOLIC", "mmHg"], ["inputDiaBP", "BLOOD_PRESSURE_DIASTOLIC", "mmHg"],
                ["inputTemp", "BODY_TEMPERATURE", "°C"], ["inputGlucose", "BLOOD_GLUCOSE", "mg/dL"],
                ["inputSleepHours", "SLEEP_DURATION", "h"], ["inputSleepQuality", "SLEEP_QUALITY", "score_1_5"],
                ["inputSleepInterruptions", "SLEEP_INTERRUPTION_COUNT", "count"],
                ["inputFatigue", "FATIGUE_LEVEL", "score_1_5"], ["inputMood", "MOOD_LEVEL", "score_1_5"],
                ["inputStress", "STRESS_LEVEL", "score_1_5"], ["inputMotivation", "WELLBEING_LEVEL", "score_1_5"]
            ];
            const measuredAt = new Date().toISOString();
            const toScore = (raw) => ({
                "very poor": 1, "very bad": 1, poor: 2, bad: 2, low: 1,
                fair: 3, neutral: 3, moderate: 3, good: 4, high: 4,
                "very good": 5, "very high": 5, excellent: 5
            }[String(raw).toLowerCase()] || Number(raw));

            const entries = metricInputs.map(([id, metricType, unit]) => {
                const el = document.getElementById(id);
                const raw = el?.value;
                if (el?.tagName === "SELECT" && !this.explicitMetricSelections.has(id)) return null;
                const value = raw === "" || raw == null ? null : (unit.startsWith("score") ? toScore(raw) : Number(raw));
                return value == null || !Number.isFinite(value) ? null : {
                    metricType, value, unit, measuredAt, source: "MANUAL"
                };
            }).filter(Boolean);

            if (!entries.length && !formData.symptoms.list.length && !formData.wellbeing.notes.trim()) {
                alert("Introdu cel puțin o măsurătoare, un simptom sau o observație înainte de a finaliza.");
                return;
            }

            try {
                const saved = await window.apiService.createCheckIn({
                    type: checkinType, date: todayStr, metrics: entries,
                    symptomSeverity: formData.symptoms.severity,
                    reportedSymptoms: formData.symptoms.list.join(", "),
                    observations: formData.wellbeing.notes
                });
                result = {
                    success: true,
                    data: {
                        createdAt: saved.submittedAt || new Date().toISOString(),
                        id: `checkin-${saved.id}`,
                        checkinType: saved.type || checkinType,
                        metrics: saved.metrics || entries,
                        vitals: formData.vitals,
                        sleep: formData.sleep,
                        wellbeing: formData.wellbeing,
                        symptoms: { list: [] },
                        status: `Check-in ${saved.type || checkinType} salvat în backend`,
                        recommendations: [],
                        persistedInBackend: true
                    }
                };
            } catch (error) {
                alert(`Trimiterea check-in-ului a eșuat: ${error.message}`);
                return;
            }
        } else {
            result = assessmentStorage.saveAssessment(this.currentAstronautId, formData);
            if (result.success) result.data = { ...result.data, persistedInBackend: false };
        }

        if (result.success) {
            this.closeWizard();
            document.getElementById("selfAssessmentForm").reset();
            this.explicitMetricSelections.clear();
            this.renderSummary(result.data);
            await this.refreshAll();
        } else {
            alert("Eroare la salvarea evaluării.");
        }
    }

    evaluateAssessment(data) {
        let status = "Normal / No immediate concern";
        const recs = [];
        const hasEmergency = data.symptoms.list.includes("Chest discomfort") || data.symptoms.list.includes("Shortness of breath");
        const highStress = data.wellbeing.stress === "High" || data.wellbeing.stress === "Very High";
        const poorSleep = data.sleep.hours && parseFloat(data.sleep.hours) < 6;

        if (hasEmergency || data.symptoms.severity === "Severe") {
            status = "Urgent – Follow Mission Medical Protocol";
            recs.push({ title: "Protocol Medical de Urgență", desc: "Contactați imediat chirurgul de zbor." });
        } else if (highStress || poorSleep || data.symptoms.list.length > 0) {
            status = "Attention Recommended";
            recs.push({ title: "Optimizare Odihnă & Stres", desc: "Se recomandă sesiuni de relaxare și somn suplimentar." });
        } else {
            recs.push({ title: "Menținere Rutină", desc: "Parametri în limite nominale." });
        }
        return { status, recommendations: recs };
    }

    renderSummary(data) {
        const container = document.getElementById("summaryContentBody");
        const badge = document.getElementById("summaryStatusBadge");
        const summaryBox = document.getElementById("assessmentSummaryContainer");
        if (!container || !summaryBox) return;

        badge.textContent = data.status.toUpperCase();
        badge.style.color = data.status.includes("Urgent") ? "var(--accent-red)" : data.status.includes("Attention") ? "var(--accent-yellow)" : "var(--accent-green)";

        if (data.persistedInBackend) {
            const metricList = (data.metrics || []).map(m => `<li>${escapeHtml(m.metricType)}: <strong>${escapeHtml(m.value)} ${escapeHtml(m.unit)}</strong></li>`).join("");
            container.innerHTML = `<div style="font-size:.9rem;color:var(--accent-green);">✓ Check-in ${escapeHtml(data.checkinType)} salvat în backend.</div><ul>${metricList}</ul>`;
            summaryBox.style.display = "flex";
            return;
        }

        const symptomsHtml = (data.symptoms.list && data.symptoms.list.length > 0) ? data.symptoms.list.join(", ") : "Niciun simptom.";
        const recHtml = (data.recommendations || []).map(r => `
            <div style="background: var(--bg-primary); padding: 10px; border-radius: 6px; border-left: 3px solid var(--accent-cyan);">
                <strong>${escapeHtml(r.title)}</strong>
                <p style="font-size: 0.85rem; color: var(--text-muted); margin-top: 2px;">${escapeHtml(r.desc)}</p>
            </div>
        `).join("");

        container.innerHTML = `
            <div style="font-size: 0.85rem; color: var(--accent-cyan); font-family: var(--font-tech);">ID: ${escapeHtml(data.id)} | ${escapeHtml(data.createdAt)}</div>
            <div class="wizard-grid" style="grid-template-columns: 1fr 1fr;">
                <div style="background: var(--bg-card); padding: 12px; border-radius: 6px;">
                    <div style="font-size: 0.78rem; color: var(--text-muted);">Semne Vitale</div>
                    <div style="margin-top: 4px;">Puls: <strong>${escapeHtml(data.vitals.heartRate || "-")}</strong> BPM | SpO₂: <strong>${escapeHtml(data.vitals.spO2 || "-")}%</strong> | TA: <strong>${escapeHtml(data.vitals.sysBP || "-")}/${escapeHtml(data.vitals.diaBP || "-")}</strong></div>
                </div>
                <div style="background: var(--bg-card); padding: 12px; border-radius: 6px;">
                    <div style="font-size: 0.78rem; color: var(--text-muted);">Somn & Stres</div>
                    <div style="margin-top: 4px;">Somn: <strong>${escapeHtml(data.sleep.hours || "-")}h</strong> (${escapeHtml(data.sleep.quality || "-")}) | Stres: <strong>${escapeHtml(data.wellbeing.stress || "-")}</strong></div>
                </div>
            </div>
            <div style="font-size: 0.88rem; color: var(--accent-yellow);">Simptome: ${escapeHtml(symptomsHtml)}</div>
            ${recHtml}
        `;
        summaryBox.style.display = "flex";
    }

    async renderHistory(activeId = null) {
        let assessments = assessmentStorage.getAssessments(this.currentAstronautId);
        let backendError = "";
        if (window.apiService?.isApiMode) {
            try {
                const page = await window.apiService.getCheckIns();
                assessments = (page?.content || []).map(checkin => ({
                    id: `checkin-${checkin.id}`,
                    checkinType: checkin.type,
                    createdAt: checkin.submittedAt || checkin.date,
                    status: `Check-in ${checkin.type} · backend`,
                    metrics: checkin.metrics || [],
                    vitals: {}, sleep: {}, wellbeing: {}, symptoms: { list: [] },
                    persistedInBackend: true
                }));
            } catch (error) {
                backendError = error.message;
                assessments = [];
            }
        }

        const container = document.getElementById("historyListContainer");
        const timeEl = document.getElementById("lastAssessmentTime");
        const badgeCount = document.getElementById("storageCountBadge");

        if (badgeCount) badgeCount.textContent = `${assessments.length} ${window.apiService?.isApiMode ? "backend" : "salvate"}`;
        if (timeEl) timeEl.textContent = assessments.length > 0 ? assessments[0].createdAt : "Niciuna";
        if (!container) return;

        if (assessments.length === 0) {
            container.innerHTML = `<div style="font-size: 0.9rem; color: var(--text-muted);">${escapeHtml(backendError || "Nicio evaluare înregistrată încă.")}</div>`;
            return;
        }

        container.innerHTML = "";
        assessments.slice(0, 5).forEach((item, idx) => {
            const isActive = item.id === activeId;
            const row = document.createElement("div");
            row.className = "history-row";
            if (isActive) {
                row.style.borderColor = "var(--accent-cyan)";
                row.style.background = "rgba(0, 240, 255, 0.06)";
            }
            row.innerHTML = `
                <div>
                    <strong>#${assessments.length - idx} – ${escapeHtml(item.createdAt)}</strong>
                    <span style="margin-left: 10px; font-size: 0.82rem; color: var(--accent-cyan);">${escapeHtml(item.status)}</span>
                </div>
                <div style="font-size: 0.85rem; font-weight: bold; color: ${isActive ? "var(--accent-cyan)" : "var(--text-muted)"};">
                    ${isActive ? "Închide ▲" : "Detalii →"}
                </div>
            `;
            row.addEventListener("click", () => {
                const summaryBox = document.getElementById("assessmentSummaryContainer");
                if (isActive && summaryBox.style.display === "flex") {
                    summaryBox.style.display = "none";
                    this.renderHistory(null);
                } else {
                    this.renderSummary(item);
                    this.renderHistory(item.id);
                }
            });
            container.appendChild(row);
        });
    }
}

document.addEventListener("DOMContentLoaded", () => {
    window.selfAssessmentManager = new SelfAssessmentManager();
});
