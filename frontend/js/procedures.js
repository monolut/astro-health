const PROCEDURES_DATA = [
    {
        id: 'heart_rate',
        name: 'Heart Rate Measurement',
        category: 'CARDIOVASCULAR',
        desc: 'Măsurarea ritmului cardiac în repaus sau post-efort folosind senzorul optic al habitatului.',
        equipment: 'Pulse Oximeter / ECG Sensor',
        duration: '2 min',
        difficulty: 'Ușor',
        stepImages: [
            'assets/images/Step1-HeartRate.png',
            'assets/images/Step2-HeartRate.png',
            'assets/images/Step3-HeartRate.jpg'
        ],
        hasTimer: true,
        timerSeconds: 60,
        steps: [
            { title: 'Pregătire Echipament & Senzor', text: 'Asigură-te că senzorul optic este curat și așezat corect pe degetul arătător sau pe piept.', warning: 'Calibrează senzorul înainte de fiecare citire clinică pentru a evita erorile de telemetrie.' },
            { title: 'Achiziție Semnal Optic', text: 'Menține o poziție relaxată, fără mișcări bruște, timp de 60 de secunde în timp ce sistemul citește pulsul.', warning: 'Evită vorbirea sau flexarea mușchilor în timpul achiziției.' },
            { title: 'Introducere Valoare BPM', text: 'Verifică valoarea pe terminal și introdu ritmul cardiac în câmpul dedicat.', warning: 'Valorile în afara intervalului 50-140 BPM vor declanșa o alertă medicală automată.' }
        ]
    },
    {
        id: 'blood_pressure',
        name: 'Blood Pressure Measurement',
        category: 'HEMODYNAMIC',
        desc: 'Evaluarea presiunii arteriale sistolice și diastolice pentru monitorizarea hemodinamică în microgravitație.',
        equipment: 'Digital Sphygmomanometer',
        duration: '3 min',
        difficulty: 'Mediu',
        stepImages: [
            'assets/images/Step1-BloodPressure.jpg',
            'assets/images/Step2-BloodPressure.jpg',
            'assets/images/Step3-BloodPressure.jpg'
        ],
        hasTimer: true,
        timerSeconds: 45,
        steps: [
            { title: 'Poziționare Manșetă', text: 'Fixează manșeta tesiometrului pe brațul stâng, la nivelul inimii.', warning: 'Asigură-te că manșeta nu este prea strânsă înainte de umflare.' },
            { title: 'Umflare & Citire Automată', text: 'Pornește dispozitivul și rămâi în repaus absolut până la finalizarea ciclică a presiunii.', warning: 'Nu mișca brațul în timpul deflării manșetei.' },
            { title: 'Introducere Valori Tensiune', text: 'Introdu valorile obținute pentru Sistolică și Diastolică în mmHg.', warning: 'Valori critice peste 140/90 mmHg necesită raportare către Ofițerul Medical.' }
        ]
    },
    {
        id: 'temperature',
        name: 'Body Temperature Measurement',
        category: 'THERMAL REGULATION',
        desc: 'Verificarea temperaturii corporale centrale pentru detectarea precoce a infecțiilor sau a stresului termic.',
        equipment: 'Infrared Tympanic Thermometer',
        duration: '1 min',
        difficulty: 'Ușor',
        stepImages: [
            'assets/images/Step1-BodyTemperature.jpg',
            'assets/images/Step2-BodyTemperature.jpg',
            'assets/images/Step3-BodyTemperature.jpg'
        ],
        hasTimer: false,
        steps: [
            { title: 'Pregătire & Igienă Sensor', text: 'Verifică igiena capului de unică folosință al termometrului infraroșu.', warning: 'Folosește un nou cap protector steril pentru fiecare măsurătoare.' },
            { title: 'Scanare Membrană Timpanică', text: 'Plasează ușor senzorul în canalul auditiv extern și apasă butonul de scanare.', warning: 'Evită inserția forțată în canalul auditiv.' },
            { title: 'Introducere Temperatură °C', text: 'Introdu valoarea temperaturii centrale în grade Celsius.', warning: 'Temperaturile peste 37.8°C indică stare febrilă.' }
        ]
    },
    {
        id: 'spo2',
        name: 'Blood Oxygen Saturation (SpO2)',
        category: 'RESPIRATORY',
        desc: 'Monitorizarea saturației oxigenului în sânge și a eficienței schimbului gazos pulmonar.',
        equipment: 'Finger Pulse Oximeter',
        duration: '2 min',
        difficulty: 'Ușor',
        stepImages: [
            'assets/images/Step1-BloodOxigen.jpg',
            'assets/images/Step2-BloodOxigen.jpg',
            'assets/images/Step3-BloodOxigen.jpg'
        ],
        hasTimer: true,
        timerSeconds: 30,
        steps: [
            { title: 'Poziționare Oximetru', text: 'Introdu degetul în oximetru cu ecranul orientat în sus.', warning: 'Asigură-te că unghia nu are lac sau ojă care ar putea bloca senzorul optic.' },
            { title: 'Stabilizare Flux Periferic', text: 'Așteaptă 15-20 secunde până când unda pletismografică devine stabilă.', warning: 'Menține mâna sprijinită pe o suprafață stabilă.' },
            { title: 'Introducere SpO2 (%)', text: 'Introdu procentul de saturație a oxigenului afișat pe ecran.', warning: 'Valori sub 95% necesită administrare suplimentară de oxigen.' }
        ]
    },
    {
        id: 'glucose',
        name: 'Blood Glucose Measurement',
        category: 'METABOLIC',
        desc: 'Testarea glicemiei capilare pentru evaluarea metabolismului energetic în misiune.',
        equipment: 'Glucometer Kit',
        duration: '4 min',
        difficulty: 'Mediu',
        stepImages: [
            'assets/images/Step1- Blood Glucose.jpg',
            'assets/images/Step2- Blood Glucose.jpg',
            'assets/images/Step3- Blood Glucose.jpg'
        ],
        hasTimer: false,
        steps: [
            { title: 'Pregătire Kit & Bandeletă', text: 'Pregătește o bandeletă reactivă în glucometru și lanțeta sterilă.', warning: 'Verifică data de expirare a bandeletelor reactive.' },
            { title: 'Prelevare Micro-probă Sânge', text: 'Înțeapă ușor lateralul vârfului degetului și aplică picătura pe bandeletă.', warning: 'Dezinfectează locul înțepăturii înainte de procedură.' },
            { title: 'Introducere Glicemie mg/dL', text: 'Citește valoarea digitală și introdu-o în sistemul ASTRA.', warning: 'Valorile hipoglicemice sau hiperglicemice majore declanșează protocolul de nutriție.' }
        ]
    },
    {
        id: 'mental_wellbeing',
        name: 'Mental Wellbeing Assessment',
        category: 'PSYCHO-SOCIAL',
        desc: 'Evaluarea rapidă a stării psiho-emoționale și a nivelului de stres în medii izolate.',
        equipment: 'ASTRA Terminal Interface',
        duration: '3 min',
        difficulty: 'Ușor',
        stepImages: [],
        hasTimer: false,
        steps: [
            { title: 'Autoevaluare Oboseală', text: 'Analizează nivelul actual de oboseală cognitivă și claritate mentală.', warning: 'Răspunde onest pentru calibrarea suportului AI.' },
            { title: 'Selecție Stare Emoțională', text: 'Selectează starea de spirit generală din ultimele 12 ore.', warning: 'Datele sunt confidențiale și destinate echipei medicale de misiune.' },
            { title: 'Finalizare & Jurnal', text: 'Trimite evaluarea psiho-emoțională pentru a actualiza scorul de reziliență.', warning: 'Scorurile de stres ridicat vor programa o sesiune cu Companionul AI.' }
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
            document.getElementById('procCategoryBadge').textContent = 'Nicio selecție';
            document.getElementById('procActiveTitle').textContent = 'Alege o procedură';
            document.getElementById('procActiveDesc').textContent = 'Selectează un protocol din lista din stânga pentru a vedea pașii și a începe.';
            if (stepper) stepper.style.display = 'none';
            if (splitContent) splitContent.style.display = 'none';
            if (inputWrapper) inputWrapper.style.display = 'none';
            if (previousButton) previousButton.disabled = true;
            if (cancelButton) cancelButton.disabled = true;
            if (nextButton) {
                nextButton.disabled = true;
                nextButton.textContent = 'Alege o procedură';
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

        // Update Stepper classes & adăugare click pentru navigare directă
        document.querySelectorAll('.step-pill').forEach((pill, i) => {
            pill.className = 'step-pill';
            if (i < this.currentStepIndex) pill.classList.add('completed');
            else if (i === this.currentStepIndex) pill.classList.add('active');

            // Asigurăm că fiecare pas poate fi apăsat direct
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
            if (titleHeading) titleHeading.innerHTML = `<span>📌</span> Pasul ${this.currentStepIndex + 1}: ${step.title}`;
            if (textContent) textContent.textContent = step.text;
            if (warningBox) {
                warningBox.style.display = 'flex';
                warningBox.innerHTML = `<span>⚠️</span> <strong>Atenție misiune:</strong> ${step.warning}`;
            }
            if (inputWrapper) inputWrapper.style.display = 'none';
            if (splitContent) splitContent.style.display = 'grid';
            if (nextBtn) nextBtn.textContent = this.currentStepIndex === totalSteps - 1 ? 'Mergi la Introducere Valori ➔' : 'Următorul Pas ➔';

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
            if (nextBtn) nextBtn.textContent = 'Finalizează & Salvează 🟢';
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
                if (timerText) timerText.textContent = '✅ Gata!';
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
                    <label class="input-label">Ritm Cardiac (BPM)</label>
                    <input type="number" id="inputVal1" class="input-field" placeholder="Introdu valoarea măsurată" min="40" max="200" required>
                </div>
            `;
        } else if (procId === 'blood_pressure') {
            grid.innerHTML = `
                <div class="input-group">
                    <label class="input-label">Tensiune Sistolică (mmHg)</label>
                    <input type="number" id="inputVal1" class="input-field" placeholder="Sistolică" min="1" required>
                </div>
                <div class="input-group">
                    <label class="input-label">Tensiune Diastolică (mmHg)</label>
                    <input type="number" id="inputVal2" class="input-field" placeholder="Diastolică" min="1" required>
                </div>
            `;
        } else if (procId === 'temperature') {
            grid.innerHTML = `
                <div class="input-group">
                    <label class="input-label">Temperatură Centrală (°C)</label>
                    <input type="number" step="0.1" id="inputVal1" class="input-field" placeholder="Temperatură măsurată" min="1" required>
                </div>
            `;
        } else if (procId === 'spo2') {
            grid.innerHTML = `
                <div class="input-group">
                    <label class="input-label">Saturație Oxigen SpO2 (%)</label>
                    <input type="number" id="inputVal1" class="input-field" placeholder="SpO₂ măsurat" min="0" max="100" required>
                </div>
            `;
        } else if (procId === 'glucose') {
            grid.innerHTML = `
                <div class="input-group">
                    <label class="input-label">Glicemie Capilară (mg/dL)</label>
                    <input type="number" id="inputVal1" class="input-field" placeholder="Glicemie măsurată" min="1" required>
                </div>
            `;
        } else {
            grid.innerHTML = `
                <div class="input-group">
                    <label class="input-label">Stare Psiho-Emoțională / Stres</label>
                    <select id="inputVal1" class="input-field">
                        <option value="Calm / Optimal">😊 Calm / Optimal</option>
                        <option value="Moderat Stresat">😐 Moderat Stresat</option>
                        <option value="Obosit / Critic">⚠️ Obosit / Critic</option>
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
                sensorButton.title = 'Nu există integrare cu senzori reali în backend.';
                sensorButton.textContent = 'Senzor real indisponibil';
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

            alert('📡 Telemetrie preluată cu succes de la senzorii habitatului Artemis!');
        });

        document.getElementById('btnClearHistory')?.addEventListener('click', () => {
            if (confirm('Sigur dorești să ștergi istoricul măsurătorilor din jurnalul misiunii?')) {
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
            toggle.setAttribute('aria-label', collapsed ? 'Extinde meniul de protocoale' : 'Restrânge meniul de protocoale');
            const icon = toggle.querySelector('.protocol-toggle-icon');
            const label = toggle.querySelector('.protocol-toggle-label');
            if (icon) icon.textContent = collapsed ? '☰' : '‹';
            if (label) label.textContent = collapsed ? 'Protocoale' : 'Restrânge';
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
            alert('Introdu toate valorile măsurate înainte de finalizarea procedurii.');
            return;
        }

        let measurementText = val1;
        if (p.id === 'heart_rate') measurementText += ' BPM';
        else if (p.id === 'blood_pressure') measurementText = `${val1}/${val2} mmHg`;
        else if (p.id === 'temperature') measurementText += ' °C';
        else if (p.id === 'spo2') measurementText += ' %';
        else if (p.id === 'glucose') measurementText += ' mg/dL';

        let source = 'LOCAL ONLY · măsurătoare introdusă manual';
        let backendSaved = false;
        const user = window.authService?.getCurrentUser();
        if (window.apiService?.isApiMode && user?.role === 'ASTRONAUT') {
            const candidates = p.id === 'heart_rate' ? [{metricType:'HEART_RATE',value:Number(val1),unit:'bpm'}]
                : p.id === 'blood_pressure' ? [{metricType:'BLOOD_PRESSURE_SYSTOLIC',value:Number(val1),unit:'mmHg'},{metricType:'BLOOD_PRESSURE_DIASTOLIC',value:Number(val2),unit:'mmHg'}]
                : p.id === 'spo2' ? [{metricType:'SPO2',value:Number(val1),unit:'%'}] : [];
            if (candidates.length && candidates.every(metric => Number.isFinite(metric.value) && metric.value >= 0)) {
                try {
                    for (const metric of candidates) await window.apiService.createQuickUpdate({...metric,measuredAt:new Date().toISOString()});
                    source = 'BACKEND · Quick Update manual';
                    backendSaved = true;
                } catch (error) {
                    source = 'PARTIAL / LOCAL · verifică istoricul backend';
                    alert(`Valoarea a fost introdusă, dar salvarea backend nu a putut fi confirmată complet: ${error.message}`);
                }
            }
        }

        const historyItem = {
            date: new Date().toLocaleString('ro-RO'),
            name: p.name,
            measurement: measurementText,
            status: 'Completat 🟢',
            source
        };

        let history = [];
        try {
            history = JSON.parse(localStorage.getItem(this.storageKey) || '[]');
        } catch(e) {}

        history.unshift(historyItem);
        localStorage.setItem(this.storageKey, JSON.stringify(history));

        if (backendSaved) alert(`✅ Procedura a fost finalizată și valoarea a fost salvată separat ca Quick Update în backend.`);
        else if (window.apiService?.isApiMode) alert(`Procedura a fost finalizată. Rezultatul este doar local; această procedură nu are un tip metric suportat de backend sau nu s-a putut confirma salvarea.`);
        else alert(`Procedura a fost finalizată și salvată doar local în modul demo.`);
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
            tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--text-muted);">Nicio procedură înregistrată recent în jurnalul de misiune.</td></tr>`;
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
