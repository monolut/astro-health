const PROCEDURES_DATA = [
    {
        id: 'heart_rate',
        name: 'Heart Rate Measurement',
        category: 'CARDIOVASCULAR',
        desc: 'Measurement of resting or post-exertion heart rate using the habitat optical sensor.',
        equipment: 'Pulse Oximeter / ECG Sensor',
        duration: '2 min',
        difficulty: 'Easy',
        stepImages: [
            'assets/images/Step1-HeartRate.png',
            'assets/images/Step2-HeartRate.png',
            'assets/images/Step3-HeartRate.jpg'
        ],
        hasTimer: true,
        timerSeconds: 60,
        steps: [
            { title: 'Equipment & Sensor Preparation', text: 'Ensure the optical sensor is clean and properly placed on the index finger or chest.', warning: 'Calibrate the sensor before each clinical reading to avoid telemetry errors.' },
            { title: 'Optical Signal Acquisition', text: 'Maintain a relaxed position without sudden movements for 60 seconds while the system reads your pulse.', warning: 'Avoid speaking or flexing muscles during signal acquisition.' },
            { title: 'Enter BPM Value', text: 'Check the reading on the terminal and enter the heart rate in the designated field.', warning: 'Values outside the 50–140 BPM range will trigger an automatic medical alert.' }
        ]
    },
    {
        id: 'blood_pressure',
        name: 'Blood Pressure Measurement',
        category: 'HEMODYNAMIC',
        desc: 'Assessment of systolic and diastolic arterial pressure for hemodynamic monitoring in microgravity.',
        equipment: 'Digital Sphygmomanometer',
        duration: '3 min',
        difficulty: 'Medium',
        stepImages: [
            'assets/images/Step1-BloodPressure.jpg',
            'assets/images/Step2-BloodPressure.jpg',
            'assets/images/Step3-BloodPressure.jpg'
        ],
        hasTimer: true,
        timerSeconds: 45,
        steps: [
            { title: 'Cuff Positioning', text: 'Secure the sphygmomanometer cuff on the left arm, at heart level.', warning: 'Ensure the cuff is not too tight before inflation.' },
            { title: 'Inflation & Automated Reading', text: 'Start the device and remain completely still until the pressure cycle finishes.', warning: 'Do not move your arm while the cuff is deflating.' },
            { title: 'Enter Blood Pressure Values', text: 'Enter the obtained Systolic and Diastolic values in mmHg.', warning: 'Critical values above 140/90 mmHg require reporting to the Medical Officer.' }
        ]
    },
    {
        id: 'temperature',
        name: 'Body Temperature Measurement',
        category: 'THERMAL REGULATION',
        desc: 'Core body temperature check for early detection of infections or thermal stress.',
        equipment: 'Infrared Tympanic Thermometer',
        duration: '1 min',
        difficulty: 'Easy',
        stepImages: [
            'assets/images/Step1-BodyTemperature.jpg',
            'assets/images/Step2-BodyTemperature.jpg',
            'assets/images/Step3-BodyTemperature.jpg'
        ],
        hasTimer: false,
        steps: [
            { title: 'Sensor Preparation & Hygiene', text: 'Verify the cleanliness of the disposable probe cover on the infrared thermometer.', warning: 'Use a new sterile protective cover for each measurement.' },
            { title: 'Tympanic Membrane Scan', text: 'Gently place the sensor into the outer ear canal and press the scan button.', warning: 'Avoid forceful insertion into the ear canal.' },
            { title: 'Enter Temperature (°C)', text: 'Enter the core temperature reading in degrees Celsius.', warning: 'Temperatures above 37.8°C indicate a febrile state.' }
        ]
    },
    {
        id: 'spo2',
        name: 'Blood Oxygen Saturation (SpO2)',
        category: 'RESPIRATORY',
        desc: 'Monitoring blood oxygen saturation and pulmonary gas exchange efficiency.',
        equipment: 'Finger Pulse Oximeter',
        duration: '2 min',
        difficulty: 'Easy',
        stepImages: [
            'assets/images/Step1-BloodOxigen.jpg',
            'assets/images/Step2-BloodOxigen.jpg',
            'assets/images/Step3-BloodOxigen.jpg'
        ],
        hasTimer: true,
        timerSeconds: 30,
        steps: [
            { title: 'Oximeter Placement', text: 'Insert your finger into the oximeter with the display facing upward.', warning: 'Ensure the nail has no polish or coating that could block the optical sensor.' },
            { title: 'Peripheral Flow Stabilization', text: 'Wait 15–20 seconds until the plethysmographic waveform stabilizes.', warning: 'Keep your hand resting on a stable surface.' },
            { title: 'Enter SpO2 (%)', text: 'Enter the oxygen saturation percentage shown on the display.', warning: 'Values below 95% require supplemental oxygen administration.' }
        ]
    },
    {
        id: 'glucose',
        name: 'Blood Glucose Measurement',
        category: 'METABOLIC',
        desc: 'Capillary blood glucose testing to evaluate energy metabolism during the mission.',
        equipment: 'Glucometer Kit',
        duration: '4 min',
        difficulty: 'Medium',
        stepImages: [
            'assets/images/Step1- Blood Glucose.jpg',
            'assets/images/Step2- Blood Glucose.jpg',
            'assets/images/Step3- Blood Glucose.jpg'
        ],
        hasTimer: false,
        steps: [
            { title: 'Kit & Test Strip Preparation', text: 'Insert a test strip into the glucometer and prepare a sterile lancet.', warning: 'Check the expiration date of the test strips.' },
            { title: 'Capillary Micro-Sample Collection', text: 'Gently prick the side of your fingertip and apply the blood drop to the test strip.', warning: 'Disinfect the puncture site prior to the procedure.' },
            { title: 'Enter Blood Glucose (mg/dL)', text: 'Read the digital value and enter it into the ASTRA system.', warning: 'Severe hypoglycemic or hyperglycemic values trigger the nutrition protocol.' }
        ]
    },
    {
        id: 'mental_wellbeing',
        name: 'Mental Wellbeing Assessment',
        category: 'PSYCHO-SOCIAL',
        desc: 'Rapid evaluation of psycho-emotional state and stress levels in isolated environments.',
        equipment: 'ASTRA Terminal Interface',
        duration: '3 min',
        difficulty: 'Easy',
        stepImages: [],
        hasTimer: false,
        steps: [
            { title: 'Fatigue Self-Assessment', text: 'Assess your current level of cognitive fatigue and mental clarity.', warning: 'Answer honestly to calibrate AI support.' },
            { title: 'Emotional State Selection', text: 'Select your overall mood over the past 12 hours.', warning: 'Data is confidential and intended for the mission medical team.' },
            { title: 'Completion & Log', text: 'Submit the psycho-emotional assessment to update your resilience score.', warning: 'High stress scores will schedule a session with the AI Companion.' }
        ]
    }
];

class ProceduresWorkspace {
    constructor() {
        this.selectedProcedureId = null;
        this.currentStepIndex = 0;
        this.storageKey = 'astra_procedure_history';
        this.timerInterval = null;
        this.remainingSeconds = 0;
        this.protocolsCollapsed = false;
        this.init();
    }

    init() {
        this.renderProtocolList();
        this.loadActiveProcedure();
        this.renderHistory();
        this.bindEvents();
    }

    get currentProcedure() {
        return PROCEDURES_DATA.find(p => p.id === this.selectedProcedureId) || null;
    }

    renderProtocolList() {
        const container = document.getElementById('protocolListContainer');
        if (!container) return;

        container.innerHTML = PROCEDURES_DATA.map(p => {
            const isActive = p.id === this.selectedProcedureId;
            return `
                <div class="protocol-item ${isActive ? 'active' : ''}" data-id="${p.id}">
                    <div class="protocol-item-header">
                        <span class="protocol-item-name">${p.name}</span>
                        <span style="font-size: 0.85rem;">${isActive ? '👉' : '🩺'}</span>
                    </div>
                    <div class="protocol-item-meta">
                        <span>⏱️ ${p.duration}</span>
                        <span>📊 ${p.difficulty}</span>
                    </div>
                </div>
            `;
        }).join('');

        container.querySelectorAll('.protocol-item').forEach(item => {
            item.addEventListener('click', () => {
                const id = item.getAttribute('data-id');
                if (id !== this.selectedProcedureId) {
                    this.selectedProcedureId = id;
                    this.currentStepIndex = 0;
                    this.stopTimer();
                    this.renderProtocolList();
                    this.loadActiveProcedure();
                }
                this.setProtocolsCollapsed(true);
            });
        });
    }

    loadActiveProcedure() {
        const p = this.currentProcedure;
        const stepper = document.getElementById('stepperContainer');
        const splitContent = document.querySelector('.procedure-content-split');
        const inputWrapper = document.getElementById('measurementInputWrapper');
        const previousButton = document.getElementById('btnPrevStep');
        const cancelButton = document.getElementById('btnCancelProc');
        const nextButton = document.getElementById('btnNextStep');

        if (!p) {
            document.getElementById('procCategoryBadge').textContent = 'No selection';
            document.getElementById('procActiveTitle').textContent = 'Choose a procedure';
            document.getElementById('procActiveDesc').textContent = 'Select a protocol from the list on the left to view the steps and begin.';
            if (stepper) stepper.style.display = 'none';
            if (splitContent) splitContent.style.display = 'none';
            if (inputWrapper) inputWrapper.style.display = 'none';
            if (previousButton) previousButton.disabled = true;
            if (cancelButton) cancelButton.disabled = true;
            if (nextButton) {
                nextButton.disabled = true;
                nextButton.textContent = 'Choose a procedure';
            }
            return;
        }

        if (stepper) stepper.style.display = '';
        if (splitContent) splitContent.style.display = '';
        if (previousButton) previousButton.disabled = false;
        if (cancelButton) cancelButton.disabled = false;
        if (nextButton) nextButton.disabled = false;
        document.getElementById('procCategoryBadge').textContent = p.category;
        document.getElementById('procActiveTitle').textContent = p.name;
        document.getElementById('procActiveDesc').textContent = p.desc;

        this.renderStepContent();
    }

    renderStepContent() {
        const p = this.currentProcedure;
        if (!p) return;
        const totalSteps = p.steps.length;
        const isInputStep = this.currentStepIndex >= totalSteps;

        this.stopTimer();

        // Update Stepper classes & add click handlers for direct navigation
        document.querySelectorAll('.step-pill').forEach((pill, i) => {
            pill.className = 'step-pill';
            if (i < this.currentStepIndex) pill.classList.add('completed');
            else if (i === this.currentStepIndex) pill.classList.add('active');

            // Ensure each step can be clicked directly
            pill.onclick = () => {
                this.currentStepIndex = Math.min(i, totalSteps);
                this.renderStepContent();
            };
        });

        const titleHeading = document.getElementById('currentStepTitleHeading');
        const textContent = document.getElementById('currentStepTextContent');
        const warningBox = document.getElementById('instructionWarningBox');
        const inputWrapper = document.getElementById('measurementInputWrapper');
        const splitContent = document.querySelector('.procedure-content-split');
        const nextBtn = document.getElementById('btnNextStep');
        const prevBtn = document.getElementById('btnPrevStep');
        const timerOverlay = document.getElementById('procedureTimerOverlay');

        if (prevBtn) {
            prevBtn.style.visibility = this.currentStepIndex > 0 ? 'visible' : 'hidden';
        }

        if (!isInputStep) {
            const step = p.steps[this.currentStepIndex];
            if (titleHeading) titleHeading.innerHTML = `<span>📌</span> Step ${this.currentStepIndex + 1}: ${step.title}`;
            if (textContent) textContent.textContent = step.text;
            if (warningBox) {
                warningBox.style.display = 'flex';
                warningBox.innerHTML = `<span>⚠️</span> <strong>Mission advisory:</strong> ${step.warning}`;
            }
            if (inputWrapper) inputWrapper.style.display = 'none';
            if (splitContent) splitContent.style.display = 'grid';
            if (nextBtn) nextBtn.textContent = this.currentStepIndex === totalSteps - 1 ? 'Proceed to Value Entry ➔' : 'Next Step ➔';

            const img = document.getElementById('activeStepImage');
            const imageFrame = img?.closest('.procedure-image-frame');
            const imagePath = p.stepImages?.[this.currentStepIndex];
            if (img && imageFrame) {
                imageFrame.classList.remove('image-missing');
                img.alt = `${p.name} — ${step.title}`;
                img.onerror = () => {
                    imageFrame.classList.add('image-missing');
                    img.removeAttribute('src');
                };
                if (imagePath) img.src = imagePath;
                else {
                    img.removeAttribute('src');
                    imageFrame.classList.add('image-missing');
                }
            }
            const caption = document.getElementById('imageFrameCaption');
            if (caption) caption.textContent = `FIG 1.${this.currentStepIndex + 1} — ${p.name.toUpperCase()}`;

            if (this.currentStepIndex === 1 && p.hasTimer && timerOverlay) {
                timerOverlay.style.display = 'flex';
                this.startTimer(p.timerSeconds);
            } else if (timerOverlay) {
                timerOverlay.style.display = 'none';
            }
        } else {
            if (timerOverlay) timerOverlay.style.display = 'none';
            if (splitContent) splitContent.style.display = 'none';
            if (inputWrapper) {
                inputWrapper.style.display = 'flex';
                this.renderInputFields(p.id);
            }
            if (nextBtn) nextBtn.textContent = 'Finish & Save 🟢';
        }
    }

    startTimer(seconds) {
        this.remainingSeconds = seconds;
        const timerText = document.getElementById('timerCountdownText');
        if (timerText) timerText.textContent = `00:${seconds < 10 ? '0' : ''}${seconds}`;

        this.timerInterval = setInterval(() => {
            this.remainingSeconds--;
            if (timerText) {
                timerText.textContent = `00:${this.remainingSeconds < 10 ? '0' : ''}${this.remainingSeconds}`;
            }
            if (this.remainingSeconds <= 0) {
                this.stopTimer();
                if (timerText) timerText.textContent = '✅ Done!';
            }
        }, 1000);
    }

    stopTimer() {
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
            this.timerInterval = null;
        }
    }

    renderInputFields(procId) {
        const grid = document.getElementById('inputGridFields');
        if (!grid) return;

        if (procId === 'heart_rate') {
            grid.innerHTML = `
                <div class="input-group">
                    <label class="input-label">Heart Rate (BPM)</label>
                    <input type="number" id="inputVal1" class="input-field" placeholder="Enter measured value" min="40" max="200" required>
                </div>
            `;
        } else if (procId === 'blood_pressure') {
            grid.innerHTML = `
                <div class="input-group">
                    <label class="input-label">Systolic Pressure (mmHg)</label>
                    <input type="number" id="inputVal1" class="input-field" placeholder="Systolic" min="1" required>
                </div>
                <div class="input-group">
                    <label class="input-label">Diastolic Pressure (mmHg)</label>
                    <input type="number" id="inputVal2" class="input-field" placeholder="Diastolic" min="1" required>
                </div>
            `;
        } else if (procId === 'temperature') {
            grid.innerHTML = `
                <div class="input-group">
                    <label class="input-label">Core Temperature (°C)</label>
                    <input type="number" step="0.1" id="inputVal1" class="input-field" placeholder="Measured temperature" min="1" required>
                </div>
            `;
        } else if (procId === 'spo2') {
            grid.innerHTML = `
                <div class="input-group">
                    <label class="input-label">Oxygen Saturation SpO2 (%)</label>
                    <input type="number" id="inputVal1" class="input-field" placeholder="Measured SpO₂" min="0" max="100" required>
                </div>
            `;
        } else if (procId === 'glucose') {
            grid.innerHTML = `
                <div class="input-group">
                    <label class="input-label">Capillary Blood Glucose (mg/dL)</label>
                    <input type="number" id="inputVal1" class="input-field" placeholder="Measured blood glucose" min="1" required>
                </div>
            `;
        } else {
            grid.innerHTML = `
                <div class="input-group">
                    <label class="input-label">Psycho-Emotional State / Stress</label>
                    <select id="inputVal1" class="input-field">
                        <option value="Calm / Optimal">😊 Calm / Optimal</option>
                        <option value="Moderately Stressed">😐 Moderately Stressed</option>
                        <option value="Fatigued / Critical">⚠️ Fatigued / Critical</option>
                    </select>
                </div>
            `;
        }
    }

    bindEvents() {
        document.getElementById('btnToggleProtocols')?.addEventListener('click', () => {
            this.setProtocolsCollapsed(!this.protocolsCollapsed);
        });
        if (window.apiService?.isApiMode) {
            const sensorButton = document.getElementById('btnAutoSyncTelemetry');
            if (sensorButton) {
                sensorButton.disabled = true;
                sensorButton.title = 'No live sensor integration is available in the backend.';
                sensorButton.textContent = 'Live sensor unavailable';
            }
        }

        document.getElementById('btnNextStep')?.addEventListener('click', () => {
            const p = this.currentProcedure;
            if (!p) return;
            const totalSteps = p.steps.length;
            if (this.currentStepIndex < totalSteps) {
                this.currentStepIndex++;
                this.renderStepContent();
            } else {
                this.saveProcedureResult();
            }
        });

        document.getElementById('btnPrevStep')?.addEventListener('click', () => {
            if (!this.currentProcedure) return;
            if (this.currentStepIndex > 0) {
                this.currentStepIndex--;
                this.renderStepContent();
            }
        });

        document.getElementById('btnCancelProc')?.addEventListener('click', () => {
            this.currentStepIndex = 0;
            this.renderStepContent();
        });

        document.getElementById('btnAutoSyncTelemetry')?.addEventListener('click', () => {
            const val1Field = document.getElementById('inputVal1');
            const val2Field = document.getElementById('inputVal2');
            const p = this.currentProcedure;
            if (!p) return;

            if (p.id === 'heart_rate' && val1Field) val1Field.value = Math.floor(Math.random() * (85 - 65) + 65);
            else if (p.id === 'blood_pressure' && val1Field && val2Field) {
                val1Field.value = Math.floor(Math.random() * (125 - 110) + 110);
                val2Field.value = Math.floor(Math.random() * (82 - 75) + 75);
            } else if (p.id === 'temperature' && val1Field) val1Field.value = (36.5 + Math.random() * 0.4).toFixed(1);
            else if (p.id === 'spo2' && val1Field) val1Field.value = Math.floor(Math.random() * (99 - 96) + 96);
            else if (p.id === 'glucose' && val1Field) val1Field.value = Math.floor(Math.random() * (105 - 85) + 85);

            alert('📡 Telemetry successfully retrieved from Artemis habitat sensors!');
        });

        document.getElementById('btnClearHistory')?.addEventListener('click', () => {
            if (confirm('Are you sure you want to clear the measurement history from the mission log?')) {
                localStorage.removeItem(this.storageKey);
                this.renderHistory();
            }
        });
    }

    setProtocolsCollapsed(collapsed) {
        this.protocolsCollapsed = collapsed;
        const workspace = document.querySelector('.procedures-workspace');
        const toggle = document.getElementById('btnToggleProtocols');
        workspace?.classList.toggle('protocols-collapsed', collapsed);
        if (toggle) {
            toggle.setAttribute('aria-expanded', String(!collapsed));
            toggle.setAttribute('aria-label', collapsed ? 'Expand protocols menu' : 'Collapse protocols menu');
            const icon = toggle.querySelector('.protocol-toggle-icon');
            const label = toggle.querySelector('.protocol-toggle-label');
            if (icon) icon.textContent = collapsed ? '☰' : '‹';
            if (label) label.textContent = collapsed ? 'Protocols' : 'Collapse';
        }
    }

    async saveProcedureResult() {
        const p = this.currentProcedure;
        if (!p) return;
        const val1 = document.getElementById('inputVal1')?.value || 'N/A';
        const val2 = document.getElementById('inputVal2')?.value;

        const numericProcedures = new Set(['heart_rate', 'blood_pressure', 'temperature', 'spo2', 'glucose']);
        if (val1 === 'N/A' || (numericProcedures.has(p.id) && (!Number.isFinite(Number(val1)) || Number(val1) <= 0)) ||
            (p.id === 'blood_pressure' && (!val2 || !Number.isFinite(Number(val2)) || Number(val2) <= 0))) {
            alert('Please enter all measured values before finishing the procedure.');
            return;
        }

        let measurementText = val1;
        if (p.id === 'heart_rate') measurementText += ' BPM';
        else if (p.id === 'blood_pressure') measurementText = `${val1}/${val2} mmHg`;
        else if (p.id === 'temperature') measurementText += ' °C';
        else if (p.id === 'spo2') measurementText += ' %';
        else if (p.id === 'glucose') measurementText += ' mg/dL';

        let source = 'LOCAL ONLY · manually entered measurement';
        let backendSaved = false;
        const user = window.authService?.getCurrentUser();
        if (window.apiService?.isApiMode && user?.role === 'ASTRONAUT') {
            const candidates = p.id === 'heart_rate' ? [{metricType: 'HEART_RATE', value: Number(val1), unit: 'bpm'}]
                : p.id === 'blood_pressure' ? [{metricType: 'BLOOD_PRESSURE_SYSTOLIC', value: Number(val1), unit: 'mmHg'}, {metricType: 'BLOOD_PRESSURE_DIASTOLIC', value: Number(val2), unit: 'mmHg'}]
                    : p.id === 'spo2' ? [{metricType: 'SPO2', value: Number(val1), unit: '%'}] : [];
            if (candidates.length && candidates.every(metric => Number.isFinite(metric.value) && metric.value >= 0)) {
                try {
                    for (const metric of candidates) await window.apiService.createQuickUpdate({...metric, measuredAt: new Date().toISOString()});
                    source = 'BACKEND · Manual Quick Update';
                    backendSaved = true;
                } catch (error) {
                    source = 'PARTIAL / LOCAL · check backend history';
                    alert(`The value was entered, but backend saving could not be fully confirmed: ${error.message}`);
                }
            }
        }

        const historyItem = {
            date: new Date().toLocaleString('en-GB'),
            name: p.name,
            measurement: measurementText,
            status: 'Completed 🟢',
            source
        };

        let history = [];
        try {
            history = JSON.parse(localStorage.getItem(this.storageKey) || '[]');
        } catch(e) {}

        history.unshift(historyItem);
        localStorage.setItem(this.storageKey, JSON.stringify(history));

        if (backendSaved) alert(`✅ Procedure completed and the value was saved separately as a Quick Update in the backend.`);
        else if (window.apiService?.isApiMode) alert(`Procedure completed. The result is local only; this procedure does not have a backend-supported metric type or saving could not be confirmed.`);
        else alert(`Procedure completed and saved locally in demo mode.`);
        this.currentStepIndex = 0;
        this.renderStepContent();
        this.renderHistory();
    }

    renderHistory() {
        const tbody = document.getElementById('procedureHistoryBody');
        if (!tbody) return;

        let history = [];
        try {
            history = JSON.parse(localStorage.getItem(this.storageKey) || '[]');
        } catch(e) {}

        if (history.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--text-muted);">No procedures recently recorded in the mission log.</td></tr>`;
            return;
        }

        tbody.innerHTML = history.map(h => `
            <tr>
                <td>${h.date}</td>
                <td><strong>${h.name}</strong></td>
                <td><span style="font-family:monospace; color:var(--accent-cyan);">${h.measurement}</span></td>
                <td><span style="color:#10b981;">${h.status}</span></td>
                <td><span style="font-size:0.78rem; color:var(--text-muted); font-family:monospace;">${h.source}</span></td>
            </tr>
        `).join('');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.proceduresWorkspace = new ProceduresWorkspace();
});