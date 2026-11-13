const PROCEDURES_DATA = [
    {
        id: 'heart_rate',
        name: 'Heart Rate Measurement',
        desc: 'Măsurarea ritmului cardiac în repaus sau post-efort folosind senzorul optic.',
        equipment: 'Pulse Oximeter',
        duration: '2 min',
        difficulty: 'Ușor',
        icon: '❤',
        steps: [
            { title: 'Pregătire Echipament', text: 'Curăță senzorul optic și așază-l ferm pe degetul arătător.', icon: '🖐️' },
            { title: 'Achiziție Semnal', text: 'Menține o poziție relaxată, fără mișcări timp de 60 de secunde.', icon: '⏳' },
            { title: 'Introducere Valoare', text: 'Citește valoarea afișată și introdu ritmul cardiac (BPM).', icon: '🔢' }
        ]
    },
    {
        id: 'blood_pressure',
        name: 'Blood Pressure Measurement',
        desc: 'Evaluarea presiunii arteriale sistolice și diastolice în microgravitație.',
        equipment: 'Sphygmomanometer',
        duration: '3 min',
        difficulty: 'Mediu',
        icon: '🩺',
        steps: [
            { title: 'Poziționare Manșetă', text: 'Fixează manșeta pe brațul stâng, la nivelul inimii.', icon: '🦾' },
            { title: 'Umflare & Citire', text: 'Pornește dispozitivul și nu vorbi în timpul măsurătorii.', icon: '📟' },
            { title: 'Introducere Valori', text: 'Introdu valorile obținute pentru Sistolică și Diastolică (mmHg).', icon: '📊' }
        ]
    },
    {
        id: 'temperature',
        name: 'Body Temperature Measurement',
        desc: 'Verificarea temperaturii corporale centrale pentru detectarea stresului termic.',
        equipment: 'IR Thermometer',
        duration: '1 min',
        difficulty: 'Ușor',
        icon: '🌡️',
        steps: [
            { title: 'Verificare Senzor', text: 'Asigură-te că vârful termometrului este curat și igienizat.', icon: '✨' },
            { title: 'Scanare', text: 'Plasează senzorul în canalul auditiv și apasă butonul de scanare.', icon: '👂' },
            { title: 'Introducere Valoare', text: 'Introdu temperatura în grade Celsius (°C).', icon: '📉' }
        ]
    },
    {
        id: 'spo2',
        name: 'Blood Oxygen Saturation (SpO2)',
        desc: 'Monitorizarea saturației oxigenului și a schimbului gazos pulmonar.',
        equipment: 'Pulse Oximeter',
        duration: '2 min',
        difficulty: 'Ușor',
        icon: '🫁',
        steps: [
            { title: 'Aplicare Dispozitiv', text: 'Introdu degetul în oximetru cu ecranul orientat în sus.', icon: '👆' },
            { title: 'Stabilizare', text: 'Așteaptă 15 secunde până când semnalul devine stabil.', icon: '⏱️' },
            { title: 'Introducere Valoare', text: 'Introdu procentul de saturație SpO2 (%).', icon: '📋' }
        ]
    },
    {
        id: 'glucose',
        name: 'Blood Glucose Measurement',
        desc: 'Testarea glicemiei capilare pentru evaluarea metabolismului energetic.',
        equipment: 'Glucometer Kit',
        duration: '4 min',
        difficulty: 'Mediu',
        icon: '🩸',
        steps: [
            { title: 'Pregătire Kit', text: 'Pregătește bandeleta reactivă și lanțeta sterilă.', icon: '🧪' },
            { title: 'Prelevare Sânge', text: 'Înțeapă ușor vârful degetului și aplică picătura pe bandeletă.', icon: '💉' },
            { title: 'Introducere Valoare', text: 'Citește valoarea afișată pe ecran în mg/dL.', icon: '📊' }
        ]
    },
    {
        id: 'mental_wellbeing',
        name: 'Mental Wellbeing Assessment',
        desc: 'Evaluarea rapidă a stării psiho-emoționale și a nivelului de stres în izolare.',
        equipment: 'ASTRA Terminal',
        duration: '3 min',
        difficulty: 'Ușor',
        icon: '🧠',
        steps: [
            { title: 'Autoevaluare', text: 'Analizează-ți nivelul curent de oboseală și concentrare.', icon: '🧘' },
            { title: 'Selecție Stare', text: 'Alege emoji-ul care descrie cel mai bine starea ta.', icon: '😊' },
            { title: 'Finalizare', text: 'Trimite datele pentru actualizarea scorului de recuperare.', icon: '🚀' }
        ]
    }
];

class ProceduresManager {
    constructor() {
        this.currentProcedure = null;
        this.currentStepIndex = 0;
        this.storageKey = 'astra_procedure_history';
        this.init();
    }

    init() {
        this.renderLibrary();
        this.renderHistory();
        this.bindEvents();
    }

    renderLibrary() {
        const grid = document.getElementById('procedureLibraryGrid');
        if (!grid) return;

        grid.innerHTML = PROCEDURES_DATA.map(p => `
            <div class="proc-card">
                <div>
                    <div class="proc-visual-preview">${p.icon}</div>
                    <div class="proc-title">${p.name}</div>
                    <div class="proc-desc">${p.desc}</div>
                    <div class="proc-meta">
                        <span>⏱️ ${p.duration}</span>
                        <span>🛠️ ${p.equipment}</span>
                        <span>📊 ${p.difficulty}</span>
                    </div>
                </div>
                <button class="btn-action start-proc-btn" data-id="${p.id}">Start Procedură ➔</button>
            </div>
        `).join('');

        grid.querySelectorAll('.start-proc-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const procId = btn.getAttribute('data-id');
                this.startProcedure(procId);
            });
        });
    }

    startProcedure(procId) {
        this.currentProcedure = PROCEDURES_DATA.find(p => p.id === procId);
        if (!this.currentProcedure) return;

        this.currentStepIndex = 0;
        document.getElementById('procedureWorkflowModal').style.display = 'flex';
        this.renderCurrentStep();
    }

    renderCurrentStep() {
        const proc = this.currentProcedure;
        const totalSteps = proc.steps.length;

        document.getElementById('wfStepIndicator').textContent = `Pasul ${this.currentStepIndex + 1} din ${totalSteps + 1}`;
        document.getElementById('wfProcedureTitle').textContent = proc.name;

        const contentBox = document.getElementById('wfStepContent');
        const visualBox = document.getElementById('wfStepVisual');
        const warningBox = document.getElementById('wfWarningContainer');
        warningBox.innerHTML = '';

        if (this.currentStepIndex < totalSteps) {
            const step = proc.steps[this.currentStepIndex];
            contentBox.innerHTML = `
                <div style="font-weight:700; color:var(--accent-cyan); margin-bottom:6px;">${step.title}</div>
                <p>${step.text}</p>
            `;
            visualBox.textContent = step.icon || proc.icon;

            if (this.currentStepIndex === 0) {
                warningBox.innerHTML = `<div class="workflow-warning">⚠️ Asigură-te că echipamentul este calibrat înainte de a începe pașii clinici.</div>`;
            }
            document.getElementById('wfNextBtn').textContent = 'Următorul';
            document.getElementById('wfPrevBtn').style.display = this.currentStepIndex > 0 ? 'inline-block' : 'none';
        } else {
            // Pasul final de introducere a datelor (Input Valori)
            contentBox.innerHTML = this.renderInputFormForProcedure(proc.id);
            visualBox.textContent = '📝';
            warningBox.innerHTML = `<div style="font-size:0.75rem; color:var(--text-muted); margin-top:8px;">ℹ️ Notă educațională: Aceste date sunt înregistrate local în scop demonstrativ.</div>`;
            document.getElementById('wfNextBtn').textContent = 'Finalizează & Salvează';
            document.getElementById('wfPrevBtn').style.display = 'inline-block';
        }
    }

    renderInputFormForProcedure(procId) {
        if (procId === 'heart_rate') {
            return `
                <label style="display:block; font-size:0.8rem; margin-bottom:6px;">Introdu Ritmul Cardiac (BPM):</label>
                <input type="number" id="inputVal1" value="72" min="40" max="200" style="width:100%; background:var(--bg-primary); border:1px solid var(--border-color); padding:10px; border-radius:6px; color:var(--text-main); font-size:1rem;">
            `;
        } else if (procId === 'blood_pressure') {
            return `
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                    <div>
                        <label style="display:block; font-size:0.8rem; margin-bottom:6px;">Sistolică (mmHg):</label>
                        <input type="number" id="inputVal1" value="120" style="width:100%; background:var(--bg-primary); border:1px solid var(--border-color); padding:10px; border-radius:6px; color:var(--text-main); font-size:1rem;">
                    </div>
                    <div>
                        <label style="display:block; font-size:0.8rem; margin-bottom:6px;">Diastolică (mmHg):</label>
                        <input type="number" id="inputVal2" value="80" style="width:100%; background:var(--bg-primary); border:1px solid var(--border-color); padding:10px; border-radius:6px; color:var(--text-main); font-size:1rem;">
                    </div>
                </div>
            `;
        } else if (procId === 'temperature') {
            return `
                <label style="display:block; font-size:0.8rem; margin-bottom:6px;">Temperatură Centrală (°C):</label>
                <input type="number" step="0.1" id="inputVal1" value="36.6" style="width:100%; background:var(--bg-primary); border:1px solid var(--border-color); padding:10px; border-radius:6px; color:var(--text-main); font-size:1rem;">
            `;
        } else if (procId === 'spo2') {
            return `
                <label style="display:block; font-size:0.8rem; margin-bottom:6px;">Saturație Oxigen SpO2 (%):</label>
                <input type="number" id="inputVal1" value="98" min="70" max="100" style="width:100%; background:var(--bg-primary); border:1px solid var(--border-color); padding:10px; border-radius:6px; color:var(--text-main); font-size:1rem;">
            `;
        } else if (procId === 'glucose') {
            return `
                <label style="display:block; font-size:0.8rem; margin-bottom:6px;">Glicemie Capilară (mg/dL):</label>
                <input type="number" id="inputVal1" value="95" style="width:100%; background:var(--bg-primary); border:1px solid var(--border-color); padding:10px; border-radius:6px; color:var(--text-main); font-size:1rem;">
            `;
        } else {
            return `
                <label style="display:block; font-size:0.8rem; margin-bottom:6px;">Stare de spirit / Nivel Stres:</label>
                <select id="inputVal1" style="width:100%; background:var(--bg-primary); border:1px solid var(--border-color); padding:10px; border-radius:6px; color:var(--text-main); font-size:1rem;">
                    <option value="Calm / Optimal">😊 Calm / Optimal</option>
                    <option value="Moderat Stresat">😐 Moderat Stresat</option>
                    <option value="Obosit / Critic">⚠️ Obosit / Critic</option>
                </select>
            `;
        }
    }

    bindEvents() {
        document.getElementById('wfCancelBtn')?.addEventListener('click', () => {
            document.getElementById('procedureWorkflowModal').style.display = 'none';
        });

        document.getElementById('wfPrevBtn')?.addEventListener('click', () => {
            if (this.currentStepIndex > 0) {
                this.currentStepIndex--;
                this.renderCurrentStep();
            }
        });

        document.getElementById('wfNextBtn')?.addEventListener('click', () => {
            const totalSteps = this.currentProcedure.steps.length;
            if (this.currentStepIndex < totalSteps) {
                this.currentStepIndex++;
                this.renderCurrentStep();
            } else {
                this.saveProcedureResult();
            }
        });
    }

    saveProcedureResult() {
        const val1 = document.getElementById('inputVal1')?.value || 'N/A';
        const val2 = document.getElementById('inputVal2')?.value;

        let measurementText = val1;
        if (this.currentProcedure.id === 'heart_rate') measurementText += ' BPM';
        else if (this.currentProcedure.id === 'blood_pressure') measurementText = `${val1}/${val2} mmHg`;
        else if (this.currentProcedure.id === 'temperature') measurementText += ' °C';
        else if (this.currentProcedure.id === 'spo2') measurementText += ' %';
        else if (this.currentProcedure.id === 'glucose') measurementText += ' mg/dL';

        const historyItem = {
            date: new Date().toLocaleString('ro-RO'),
            name: this.currentProcedure.name,
            measurement: measurementText,
            status: 'Completat 🟢',
            source: 'Local Demo Mode'
        };

        let history = [];
        try {
            history = JSON.parse(localStorage.getItem(this.storageKey) || '[]');
        } catch(e) {}

        history.unshift(historyItem);
        localStorage.setItem(this.storageKey, JSON.stringify(history));

        document.getElementById('procedureWorkflowModal').style.display = 'none';
        alert(`✅ Procedura "${this.currentProcedure.name}" a fost finalizată și înregistrată cu succes!`);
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
            tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--text-muted);">Nicio procedură înregistrată recent.</td></tr>`;
            return;
        }

        tbody.innerHTML = history.map(h => `
            <tr>
                <td>${h.date}</td>
                <td><strong>${h.name}</strong></td>
                <td><span style="font-family:monospace; color:var(--accent-cyan);">${h.measurement}</span></td>
                <td><span style="color:var(--accent-green);">${h.status}</span></td>
                <td><span style="font-size:0.7rem; color:var(--text-muted);">${h.source}</span></td>
            </tr>
        `).join('');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.proceduresManager = new ProceduresManager();
});