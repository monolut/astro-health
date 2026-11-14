class SelfAssessmentManager {
    constructor() {
        this.currentAstronautId = "ast-01";
        this.explicitMetricSelections = new Set();
        this.todayCheckIns = [];
        this.currentStep = 0;
        this.notifiedWindows = new Set();

        // Intervale orare obligatorii pentru fiecare astronaut
        this.scheduleConfig = [
            { type: "MORNING", label: "Verificarea de dimineață", startHour: 6, endHour: 10 },
            { type: "AFTERNOON", label: "Verificarea de după-amiază", startHour: 12, endHour: 16 },
            { type: "EVENING", label: "Verificarea de seară", startHour: 18, endHour: 22 }
        ];

        this.init();
    }

    async init() {
        const user = window.authService?.getCurrentUser();
        const storageMode = document.getElementById("assessmentStorageMode");
        if (storageMode) storageMode.textContent = window.apiService?.isApiMode
            ? "Salvarea este în baza medicală când serverul răspunde."
            : "Mod demo: check-in-urile rămân în acest browser.";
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
                ? "Check-in-uri înregistrate în baza medicală"
                : "Check-in-uri salvate pe acest dispozitiv";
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
            document.getElementById("scheduledCheckinsPanel")?.scrollIntoView({behavior:"smooth", block:"start"});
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
        document.getElementById("selfAssessmentForm")?.reset();
        this.explicitMetricSelections.clear();
        const feedback = document.getElementById("assessmentFeedback");
        if (feedback) feedback.textContent = "";
        const submitButton = document.getElementById("wizardDoneBtn");
        if (submitButton) { submitButton.disabled = false; submitButton.innerHTML = 'Salvează check-in <span aria-hidden="true">✓</span>'; }
        const checkinInput = document.getElementById("checkinType");
        const badge = document.getElementById("activeSlotBadge");
        if (checkinInput) checkinInput.value = slotType;
        if (badge) badge.textContent = ({MORNING:"DIMINEAȚĂ", AFTERNOON:"DUPĂ-AMIAZĂ", EVENING:"SEARĂ"})[slotType] || slotType;

        document.getElementById("assessmentSummaryContainer").style.display = "none";
        document.getElementById("historyPanelBox").style.display = "none";
        document.getElementById("scheduledCheckinsPanel").style.display = "none";
        document.getElementById("assessmentFormContainer").style.display = "flex";

        this.goToStep(0);
        window.requestAnimationFrame(() => {
            document.getElementById("assessmentFormContainer")?.scrollIntoView({behavior:"smooth", block:"start"});
            document.querySelector(".wizard-step.active .wizard-step-intro h3")?.focus({preventScroll:true});
        });
    }

    closeWizard() {
        document.getElementById("assessmentFormContainer").style.display = "none";
        document.getElementById("historyPanelBox").style.display = "grid";
        document.getElementById("scheduledCheckinsPanel").style.display = "block";
        document.getElementById("scheduledCheckinsPanel")?.scrollIntoView({behavior:"smooth", block:"start"});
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

        if (prevBtn) prevBtn.style.display = stepIndex > 0 ? "inline-flex" : "none";
        if (nextBtn) nextBtn.style.display = stepIndex < maxStep ? "inline-flex" : "none";
        if (doneBtn) doneBtn.style.display = stepIndex === maxStep ? "inline-flex" : "none";
        const labels = ["Semne vitale", "Somn și recuperare", "Stare emoțională", "Simptome"];
        const progressText = document.getElementById("wizardProgressText");
        if (progressText) progressText.textContent = `Pasul ${stepIndex + 1} din ${maxStep + 1} · ${labels[stepIndex]}`;
        const progressBar = document.getElementById("wizardProgressBar");
        if (progressBar) progressBar.style.width = `${((stepIndex + 1) / (maxStep + 1)) * 100}%`;
        window.requestAnimationFrame(() => {
            document.getElementById("assessmentFormContainer")?.scrollIntoView({behavior:"smooth", block:"start"});
            document.querySelector(".wizard-step.active .wizard-step-intro h3")?.focus({preventScroll:true});
        });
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

    formatTimestamp(value) {
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? String(value || "Dată indisponibilă") : date.toLocaleString("ro-RO", {dateStyle:"medium", timeStyle:"short"});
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
            const slotName = ({MORNING:"Dimineață", AFTERNOON:"După-amiază", EVENING:"Seară"})[slot.type] || slot.type;
            const completedEntry = this.todayCheckIns.find(c => c.type === slot.type);
            const startMin = slot.startHour * 60;
            const endMin = slot.endHour * 60;
            const minsLeft = endMin - currentMinutes;

            let cardClass = "slot-card";
            let badgeClass = "badge-upcoming";
            let badgeText = "Urmează";
            let statusDetail = `Interval: ${String(slot.startHour).padStart(2, "0")}:00 – ${String(slot.endHour).padStart(2, "0")}:00`;
            let btnText = "Începe check-in-ul";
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
                    badgeText = `Expiră în ${minsLeft} min`;
                    statusDetail = `Fereastra se încheie la ${String(slot.endHour).padStart(2, "0")}:00.`;
                    if (!urgentSlot) {
                        urgentSlot = slot.type;
                        urgentMessage = `⏰ ATENȚIE: Mai ai doar ${minsLeft} minute până la expirarea intervalului pentru ${slot.label}!`;
                    }
                } else {
                    cardClass += " active-now";
                    badgeClass = "badge-active";
                    badgeText = "Disponibil acum";
                    statusDetail = `Poți completa până la ${String(slot.endHour).padStart(2, "0")}:00. Mai ai ${Math.floor(minsLeft / 60)} h și ${minsLeft % 60} min.`;
                }
            } else if (currentMinutes >= endMin) {
                cardClass += " overdue";
                badgeClass = "badge-overdue";
                badgeText = "Necompletat";
                statusDetail = `Intervalul s-a încheiat la ${String(slot.endHour).padStart(2, "0")}:00.`;
                btnText = "Completează check-in-ul";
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
                            <span class="slot-title">${slotName}</span>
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
        if (banner) banner.style.display = hasEmergency ? "flex" : "none";
    }

    async handleSubmitAssessment() {
        const submitButton = document.getElementById("wizardDoneBtn");
        const feedback = document.getElementById("assessmentFeedback");
        if (submitButton) { submitButton.disabled = true; submitButton.textContent = "Se salvează…"; }
        if (feedback) feedback.textContent = "Se salvează check-in-ul…";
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

        const slotName = ({MORNING:"dimineață", AFTERNOON:"după-amiază", EVENING:"seară"})[checkinType] || checkinType;
        formData.status = `Check-in de ${slotName} · ${window.apiService?.isApiMode ? "trimis la backend" : "salvat pe dispozitiv"}`;
        formData.recommendations = [];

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
                if (feedback) feedback.textContent = `Trimiterea nu a reușit: ${error.message}. Datele nu au fost confirmate ca salvate.`;
                if (submitButton) { submitButton.disabled = false; submitButton.innerHTML = 'Salvează check-in <span aria-hidden="true">✓</span>'; }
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
            if (feedback) feedback.textContent = "";
            window.requestAnimationFrame(() => document.getElementById("assessmentSummaryContainer")?.scrollIntoView({behavior:"smooth", block:"start"}));
        } else {
            if (feedback) feedback.textContent = "Salvarea check-in-ului nu a fost confirmată. Încearcă din nou.";
            if (submitButton) { submitButton.disabled = false; submitButton.innerHTML = 'Salvează check-in <span aria-hidden="true">✓</span>'; }
        }
    }

    evaluateAssessment(data) {
        return {status: "Check-in înregistrat", recommendations: []};
    }

    renderSummary(data) {
        const container = document.getElementById("summaryContentBody");
        const badge = document.getElementById("summaryStatusBadge");
        const summaryBox = document.getElementById("assessmentSummaryContainer");
        if (!container || !summaryBox) return;

        badge.textContent = data.persistedInBackend ? "TRIMIS LA BAZĂ" : "SALVAT LOCAL";

        if (data.persistedInBackend) {
            const metricList = (data.metrics || []).map(m => `<li>${escapeHtml(m.metricType)}: <strong>${escapeHtml(m.value)} ${escapeHtml(m.unit)}</strong></li>`).join("");
            container.innerHTML = `<p class="summary-save-note">✓ Check-in-ul a fost trimis la baza medicală.</p><h3>Valori incluse</h3>${metricList ? `<ul>${metricList}</ul>` : '<p>Nu ai introdus valori măsurate în acest check-in.</p>'}`;
            summaryBox.style.display = "grid";
            return;
        }

        const localTime = new Date(data.createdAt).toLocaleString("ro-RO", {dateStyle:"medium", timeStyle:"short"});
        const symptoms = data.symptoms?.list || [];
        const symptomLabels = {"Chest discomfort":"Disconfort în piept",Palpitations:"Palpitații",Dizziness:"Amețeală",Headache:"Durere de cap","Difficulty concentrating":"Dificultăți de concentrare","Muscle pain":"Durere musculară","Joint pain":"Durere articulară",Nausea:"Greață","Shortness of breath":"Dificultăți de respirație"};
        const displayValue = value => ({"Very Poor":"Foarte prost",Poor:"Prost",Fair:"Acceptabil",Good:"Bine",Excellent:"Foarte bine",Low:"Scăzut",Moderate:"Moderat",High:"Ridicat","Very High":"Foarte ridicat","Very Bad":"Foarte rău",Bad:"Rău",Neutral:"Neutru"})[value] || value || "Nespecificat";
        const values = [
            ["Puls", data.vitals?.heartRate, "bătăi/min"], ["Oxigen în sânge", data.vitals?.spO2, "%"],
            ["Tensiune", data.vitals?.sysBP && data.vitals?.diaBP ? `${data.vitals.sysBP}/${data.vitals.diaBP}` : null, "mmHg"],
            ["Temperatură", data.vitals?.temperature, "°C"], ["Somn", data.sleep?.hours, "ore"],
            ["Stare", displayValue(data.wellbeing?.mood), ""], ["Stres", displayValue(data.wellbeing?.stress), ""]
        ].filter(([, value]) => value !== null && value !== undefined && value !== "");
        const valueCards = values.map(([label,value,unit]) => `<div class="summary-value-card"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)} ${escapeHtml(unit)}</strong></div>`).join("");
        const symptomSummary = symptoms.length ? symptoms.map(item => symptomLabels[item] || item).join(", ") : "Nu ai selectat simptome.";

        container.innerHTML = `
            <p class="summary-save-note">✓ Check-in-ul a fost salvat pe acest dispozitiv. Aceste răspunsuri nu au fost trimise echipei medicale.</p>
            <p class="summary-date">${escapeHtml(localTime)} · ${escapeHtml(data.checkinType || "Check-in")}</p>
            <div class="summary-value-grid">${valueCards || '<p>Nu au fost introduse valori măsurate. Răspunsurile despre stare și somn au fost păstrate.</p>'}</div>
            <div class="summary-detail-card"><strong>Simptome</strong><p>${escapeHtml(symptomSummary)}${data.symptoms?.duration ? ` · Durată: ${escapeHtml(data.symptoms.duration)}` : ""}</p></div>
            ${data.wellbeing?.notes ? `<div class="summary-detail-card"><strong>Observație personală</strong><p>${escapeHtml(data.wellbeing.notes)}</p></div>` : ""}
            ${symptoms.some(item => ["Chest discomfort", "Shortness of breath"].includes(item)) ? '<div class="summary-emergency-note">Ai indicat un simptom care necesită atenție imediată. <a href="emergency.html">Deschide Centrul de Urgență ↗</a></div>' : ""}
        `;
        summaryBox.style.display = "grid";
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

        if (badgeCount) badgeCount.textContent = `${assessments.length} ${window.apiService?.isApiMode ? "înregistrate" : "salvate"}`;
        if (timeEl) timeEl.textContent = assessments.length > 0 ? this.formatTimestamp(assessments[0].createdAt) : "Niciunul încă";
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
                    <strong>#${assessments.length - idx} · ${escapeHtml(this.formatTimestamp(item.createdAt))}</strong>
                    <span class="history-source-label">${escapeHtml(item.checkinType || "Check-in")} · ${item.persistedInBackend || window.apiService?.isApiMode ? "baza medicală" : "salvat local"}</span>
                </div>
                <div style="font-size: 0.85rem; font-weight: bold; color: ${isActive ? "var(--accent-cyan)" : "var(--text-muted)"};">
                    ${isActive ? "Închide ▲" : "Detalii →"}
                </div>
            `;
            row.addEventListener("click", () => {
                const summaryBox = document.getElementById("assessmentSummaryContainer");
                if (isActive && summaryBox.style.display !== "none") {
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
