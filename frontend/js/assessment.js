class SelfAssessmentManager {
    constructor() {
        this.currentAstronautId = "ast-01";
        this.explicitMetricSelections = new Set();
        this.init();
    }

    async init() {
        const user = window.authService?.getCurrentUser();
        if (window.apiService?.isApiMode) {
            if (!user?.astronautId) {
                const form = document.getElementById("selfAssessmentForm");
                if (form) form.innerHTML = '<p role="status">Self-assessment-ul este disponibil conturilor de astronaut. Conturile medicale pot consulta rosterul și măsurătorile din Medical Center.</p>';
                return;
            }
            this.currentAstronautId = user.astronautId;
        }
        const astronauts = window.apiService?.isApiMode
            ? [{id: this.currentAstronautId, name: user.fullName, role: "Astronaut"}]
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
                this.renderHistory();
            });
        }

        const startBtn = document.getElementById("startNewBtn");
        const formContainer = document.getElementById("assessmentFormContainer");
        if (startBtn && formContainer) {
            startBtn.addEventListener("click", () => {
                formContainer.style.display = formContainer.style.display === "none" ? "block" : "none";
                formContainer.scrollIntoView({behavior: 'smooth'});
            });
        }

        document.querySelectorAll("input[name='symptom']").forEach(cb => {
            cb.addEventListener("change", () => this.checkEmergencySymptoms());
        });

        ["inputSleepQuality", "inputFatigue", "inputMood", "inputStress", "inputMotivation"].forEach(id => {
            const field = document.getElementById(id);
            ["change", "pointerdown", "keydown"].forEach(eventName =>
                field?.addEventListener(eventName, () => this.explicitMetricSelections.add(id)));
        });
        const historyTitle = document.getElementById("assessmentHistoryTitle");
        if (historyTitle) historyTitle.textContent = window.apiService?.isApiMode
            ? "Istoric măsurători confirmate de backend"
            : "Istoric Evaluări Salvate Local (LocalStorage)";

        const form = document.getElementById("selfAssessmentForm");
        if (form) {
            form.addEventListener("submit", (e) => {
                e.preventDefault();
                this.handleSubmitAssessment();
            });
        }

        const backBtn = document.getElementById("backToAssessmentListBtn");
        if (backBtn) {
            backBtn.addEventListener("click", () => {
                document.getElementById("assessmentSummaryContainer").style.display = "none";
            });
        }

        this.renderHistory();
    }

    checkEmergencySymptoms() {
        const checked = Array.from(document.querySelectorAll("input[name='symptom']:checked")).map(cb => cb.value);
        const banner = document.getElementById("emergencyBanner");
        const hasEmergency = checked.includes("Chest discomfort") || checked.includes("Shortness of breath");
        if (banner) banner.style.display = hasEmergency ? "block" : "none";
    }

    async handleSubmitAssessment() {
        const formData = {
            vitals: {
                heartRate: document.getElementById("inputHeartRate").value || null,
                sysBP: document.getElementById("inputSysBP").value || null,
                diaBP: document.getElementById("inputDiaBP").value || null,
                temperature: document.getElementById("inputTemp").value || null,
                glucose: document.getElementById("inputGlucose").value || null
            },
            sleep: {
                hours: document.getElementById("inputSleepHours").value || null,
                quality: window.apiService?.isApiMode && !this.explicitMetricSelections.has("inputSleepQuality") ? "" : document.getElementById("inputSleepQuality").value,
                interruptions: document.getElementById("inputSleepInterruptions").value || 0,
                fatigue: window.apiService?.isApiMode && !this.explicitMetricSelections.has("inputFatigue") ? "" : document.getElementById("inputFatigue").value
            },
            wellbeing: {
                mood: window.apiService?.isApiMode && !this.explicitMetricSelections.has("inputMood") ? "" : document.getElementById("inputMood").value,
                stress: window.apiService?.isApiMode && !this.explicitMetricSelections.has("inputStress") ? "" : document.getElementById("inputStress").value,
                motivation: window.apiService?.isApiMode && !this.explicitMetricSelections.has("inputMotivation") ? "" : document.getElementById("inputMotivation").value,
                notes: document.getElementById("inputNotes").value || ""
            },
            symptoms: {
                severity: document.getElementById("inputSeverity").value,
                duration: document.getElementById("inputDuration").value || "",
                list: Array.from(document.querySelectorAll("input[name='symptom']:checked")).map(cb => cb.value)
            }
        };

        const evaluation = this.evaluateAssessment(formData);
        formData.status = evaluation.status;
        formData.recommendations = evaluation.recommendations;

        let result;
        if (window.apiService?.isApiMode) {
            const metricInputs = [
                ["inputHeartRate", "HEART_RATE", "bpm"], ["inputSysBP", "BLOOD_PRESSURE_SYSTOLIC", "mmHg"],
                ["inputDiaBP", "BLOOD_PRESSURE_DIASTOLIC", "mmHg"], ["inputSleepHours", "SLEEP_DURATION", "h"],
                ["inputSleepQuality", "SLEEP_QUALITY", "score"], ["inputFatigue", "FATIGUE_LEVEL", "score"],
                ["inputMood", "MOOD_LEVEL", "score"], ["inputStress", "STRESS_LEVEL", "score"],
                ["inputMotivation", "WELLBEING_LEVEL", "score"]
            ];
            const toScore = (raw) => ({
                "very poor": 1,
                "very bad": 1,
                poor: 2,
                bad: 2,
                low: 2,
                fair: 3,
                neutral: 3,
                moderate: 3,
                good: 4,
                high: 4,
                "very good": 5,
                "very high": 5,
                excellent: 5,
                "very low": 1
            }[String(raw).toLowerCase()] || Number(raw));
            const entries = metricInputs.map(([id, metricType, unit]) => {
                const raw = document.getElementById(id)?.value;
                if (document.getElementById(id)?.tagName === "SELECT" && !this.explicitMetricSelections.has(id)) return null;
                const value = raw === "" || raw == null ? null : (unit === "score" ? toScore(raw) : Number(raw));
                return value == null || !Number.isFinite(value) ? null : {
                    metricType,
                    value,
                    unit,
                    measuredAt: new Date().toISOString(),
                    source: "MANUAL"
                };
            }).filter(Boolean);
            if (!entries.length) {
                alert("Introdu cel puțin o măsurătoare acceptată de backend.");
                return;
            }
            const submitButton = document.querySelector("#selfAssessmentForm button[type='submit']");
            if (submitButton) {
                submitButton.disabled = true;
                submitButton.textContent = "Se salvează…";
            }
            try {
                const saved = [];
                for (const metric of entries) saved.push(await window.apiService.createMetric(this.currentAstronautId, metric));
                result = {
                    success: true,
                    data: {
                        createdAt: saved[0]?.createdAt || new Date().toISOString(),
                        id: `metric-${saved[0]?.id}`,
                        metrics: saved, ...formData,
                        status: evaluation.status,
                        recommendations: evaluation.recommendations,
                        persistedInBackend: true
                    }
                };
            } catch (error) {
                alert(`Salvarea în backend a eșuat: ${error.message}`);
                return;
            } finally {
                if (submitButton) {
                    submitButton.disabled = false;
                    submitButton.textContent = "SUBMIT ASSESSMENT";
                }
            }
        } else {
            result = assessmentStorage.saveAssessment(this.currentAstronautId, formData);
            if (result.success) result.data = {...result.data, persistedInBackend: false};
        }

        if (result.success) {
            document.getElementById("assessmentFormContainer").style.display = "none";
            this.renderSummary(result.data);
            this.renderHistory();
            document.getElementById("selfAssessmentForm").reset();
            this.explicitMetricSelections.clear();
        } else {
            alert("Eroare la salvarea locală a evaluării.");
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
            recs.push({
                title: "Protocol Medical de Urgență",
                desc: "Contactați imediat chirurgul de zbor.",
                reason: "Simptome critice raportate."
            });
        } else if (highStress || poorSleep || data.symptoms.list.length > 0) {
            status = "Attention Recommended";
            recs.push({
                title: "Optimizare Odihnă & Stres",
                desc: "Se recomandă sesiuni de relaxare și somn suplimentar.",
                reason: "Factori de risc detectați."
            });
        } else {
            recs.push({title: "Menținere Rutină", desc: "Parametri în limite nominale.", reason: "Fără abateri."});
        }
        return {status, recommendations: recs};
    }

    renderSummary(data) {
        const container = document.getElementById("summaryContentBody");
        const badge = document.getElementById("summaryStatusBadge");
        const summaryBox = document.getElementById("assessmentSummaryContainer");

        if (!container || !summaryBox) return;

        badge.textContent = data.status.toUpperCase();
        badge.style.color = data.status.includes("Urgent") ? "var(--accent-red)" : data.status.includes("Attention") ? "var(--accent-yellow)" : "var(--accent-green)";

        let recHtml = (data.recommendations || []).map(r => `
            <div style="background: var(--bg-primary); padding: 10px; border-radius: 4px; border-left: 3px solid var(--accent-cyan);">
                <strong>${escapeHtml(r.title)}</strong>
                <p style="font-size: 0.85rem; color: var(--text-muted); margin-top: 2px;">${escapeHtml(r.desc)}</p>
            </div>
        `).join('');

        let symptomsHtml = (data.symptoms.list && data.symptoms.list.length > 0) ? data.symptoms.list.join(', ') : "Niciun simptom selectat.";

        container.innerHTML = `
            <div role="status" style="font-size:.8rem;color:var(--accent-yellow);margin-bottom:8px">${data.persistedInBackend ? "Măsurătorile compatibile au fost salvate în backend. Simptomele, notele, temperatura, glicemia și detaliile de somn neacceptate de API nu sunt persistate." : "Salvat doar în demo local; aceste date nu au fost trimise la backend."}</div>
            <div style="font-size: 0.81rem; color: var(--accent-cyan); font-family: var(--font-tech);">ID Unic: ${escapeHtml(data.id)} | Salvat la: ${escapeHtml(data.createdAt)}</div>
            <div class="form-grid" style="margin-top: 5px;">
                <div class="summary-card">
                    <div style="font-size: 0.75rem; color: var(--text-muted);">Semne Vitale</div>
                    <div style="font-size: 0.9rem; margin-top: 4px;">Puls: ${escapeHtml(data.vitals.heartRate || '-')} BPM | Tensiune: ${escapeHtml(data.vitals.sysBP || '-')}/${escapeHtml(data.vitals.diaBP || '-')} mmHg</div>
                </div>
                <div class="summary-card">
                    <div style="font-size: 0.75rem; color: var(--text-muted);">Somn & Emoțional</div>
                    <div style="font-size: 0.9rem; margin-top: 4px;">Somn: ${escapeHtml(data.sleep.hours || '-')}h | Stres: ${escapeHtml(data.wellbeing.stress || 'Nespecificat')}</div>
                </div>
            </div>
            <div class="summary-card">
                <div style="font-size: 0.75rem; color: var(--text-muted);">Simptome Raportate</div>
                <div style="font-size: 0.9rem; margin-top: 4px; color: var(--accent-yellow);">${escapeHtml(symptomsHtml)}</div>
            </div>
            <div style="font-weight: bold; font-size: 0.9rem; margin-top: 5px; color: var(--text-main);">Recomandări:</div>
            <div style="display: flex; flex-direction: column; gap: 8px;">${recHtml}</div>
        `;

        summaryBox.style.display = "block";
        summaryBox.scrollIntoView({behavior: 'smooth'});
    }

    async renderHistory(activeId = null) {
        let assessments = assessmentStorage.getAssessments(this.currentAstronautId);
        let backendError = "";
        if (window.apiService?.isApiMode) {
            try {
                const metrics = await window.apiService.getMetrics(this.currentAstronautId);
                const groups = new Map();
                metrics.forEach((metric) => {
                    const date = metric.measuredAt || metric.createdAt;
                    const day = date ? new Date(date).toLocaleDateString("ro-RO", {timeZone: "UTC"}) : "Măsurătoare";
                    if (!groups.has(day)) groups.set(day, {
                        id: `api-${metric.id}`,
                        createdAt: date,
                        status: "Date persistate în backend",
                        vitals: {heartRate: "-", sysBP: "-", diaBP: "-"},
                        sleep: {hours: "-", quality: "N/A"},
                        wellbeing: {stress: "N/A"},
                        symptoms: {list: []},
                        recommendations: [],
                        metrics: []
                    });
                    const row = groups.get(day);
                    row.metrics.push(metric);
                    if (metric.metricType === "HEART_RATE") row.vitals.heartRate = metric.value;
                    if (metric.metricType === "BLOOD_PRESSURE_SYSTOLIC") row.vitals.sysBP = metric.value;
                    if (metric.metricType === "BLOOD_PRESSURE_DIASTOLIC") row.vitals.diaBP = metric.value;
                    if (metric.metricType === "SLEEP_DURATION") row.sleep.hours = metric.value;
                    if (metric.metricType === "STRESS_LEVEL") row.wellbeing.stress = metric.value;
                });
                assessments = [...groups.values()];
            } catch (error) {
                backendError = error.message;
                assessments = [];
            }
        }
        const container = document.getElementById("historyListContainer");
        const timeEl = document.getElementById("lastAssessmentTime");
        const badgeCount = document.getElementById("storageCountBadge");

        if (badgeCount) badgeCount.textContent = `${assessments.length} ${window.apiService?.isApiMode ? "din backend" : "salvate local"}`;
        if (assessments.length > 0 && timeEl) {
            timeEl.textContent = assessments[0].createdAt;
        } else if (timeEl) {
            timeEl.textContent = "Niciuna";
        }

        if (!container) return;
        if (assessments.length === 0) {
            container.innerHTML = `<div role="status" style="font-size: 0.85rem; color: var(--text-muted);">${escapeHtml(backendError || (window.apiService?.isApiMode ? "Nicio măsurătoare disponibilă în backend. Trimite o autoevaluare pentru a începe istoricul." : "Nicio evaluare salvată local momentan."))}</div>`;
            return;
        }

        container.innerHTML = "";
        assessments.forEach((item, idx) => {
            const isActive = item.id === activeId;
            const row = document.createElement("div");
            row.className = "history-row";

            // Dacă este deschis, evidențiem cardul cu o bordură cyan și schimbăm textul în "Închide Detalii"
            if (isActive) {
                row.style.borderColor = "var(--accent-cyan)";
                row.style.background = "rgba(0, 240, 255, 0.05)";
            }

            row.innerHTML = `
                <div>
                    <strong>#${assessments.length - idx} – ${escapeHtml(item.createdAt)}</strong>
                    <div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 2px;">Status: <span style="color: var(--accent-cyan);">${escapeHtml(item.status)}</span></div>
                </div>
                <div style="font-size: 0.8rem; font-weight: bold; color: ${isActive ? 'var(--accent-cyan)' : 'var(--text-muted)'};">
                    ${isActive ? 'Închide Detalii ▲' : 'Click pentru detalii →'}
                </div>
            `;

            row.addEventListener("click", () => {
                const summaryBox = document.getElementById("assessmentSummaryContainer");

                // Dacă dă click pe același element activ, închidem detaliile
                if (isActive && summaryBox.style.display === "block") {
                    summaryBox.style.display = "none";
                    this.renderHistory(null); // Resetează starea vizuală din istoric
                } else {
                    this.renderSummary(item);
                    this.renderHistory(item.id); // Re-rindează istoricul pentru a muta butonul "Închide Detalii" pe rândul selectat
                }
            });

            container.appendChild(row);
        });
    }
}

document.addEventListener("DOMContentLoaded", () => {
    window.selfAssessmentManager = new SelfAssessmentManager();
});
