class OfflineManager {
    constructor() {
        this.lastCheckedAt = null;
        this.recordPrefixes = [
            "astra_health_user_assessments_", "astra_medical_symptoms_", "astra_guided_procedures_history_",
            "astra_env_manual_logs_", "astra_sleep_logs_", "astra_exercise_logs_", "astra_smart_alerts_"
        ];
        this.recordLabels = {
            astra_health_user_assessments_: "Autoevaluări",
            astra_medical_symptoms_: "Jurnal de simptome",
            astra_guided_procedures_history_: "Istoric proceduri ghidate",
            astra_env_manual_logs_: "Jurnal de mediu",
            astra_sleep_logs_: "Jurnal de somn",
            astra_exercise_logs_: "Jurnal de exerciții",
            astra_smart_alerts_: "Alerte locale"
        };
        this.init();
    }

    init() {
        this.profileSelect = document.getElementById("autonomyAstronautSelect");
        const apiMode = window.apiService?.isApiMode !== false;
        const user = window.authService?.getCurrentUser?.();
        const profiles = apiMode ? (user?.astronautId ? [{id: user.astronautId, name: user.fullName || user.email}] : []) : (window.DEMO_DATA?.astronauts || []);
        this.profileSelect.replaceChildren();
        profiles.forEach(profile => {
            const option = document.createElement("option");
            option.value = String(profile.id);
            option.textContent = profile.name || profile.fullName || profile.id;
            if (option.value === this.getAstronautId()) option.selected = true;
            this.profileSelect.append(option);
        });
        this.profileSelect.hidden = apiMode || profiles.length < 2;
        this.profileSelect.addEventListener("change", () => this.renderLocalData());
        document.getElementById("syncNowBtn")?.addEventListener("click", () => this.checkConnection());
        document.getElementById("exportLocalBtn")?.addEventListener("click", () => this.exportLocalData());
        window.addEventListener("online", () => this.renderNetworkState());
        window.addEventListener("offline", () => this.renderNetworkState());
        window.addEventListener("storage", () => this.renderLocalData());
        window.addEventListener("astra:modechange", () => this.renderNetworkState());
        this.renderLocalData();
        this.renderNetworkState();
        this.checkConnection({quiet: true});
    }

    getAstronautId() {
        const user = window.authService?.getCurrentUser?.();
        if (window.apiService?.isApiMode !== false) return String(user?.astronautId || "ast-01");
        return String(this.profileSelect?.value || "ast-01");
    }

    getLocalRecords() {
        const astronautId = this.getAstronautId();
        const records = [];
        for (const prefix of this.recordPrefixes) {
            const key = `${prefix}${astronautId}`;
            let value;
            try {
                const raw = localStorage.getItem(key);
                if (!raw) continue;
                value = JSON.parse(raw);
            } catch (_) { continue; }
            const count = Array.isArray(value) ? value.length : value && typeof value === "object" ? 1 : 0;
            if (count) records.push({key, label: this.recordLabels[prefix], count, value});
        }
        return records;
    }

    renderLocalData() {
        const records = this.getLocalRecords();
        const count = records.reduce((sum, item) => sum + item.count, 0);
        document.getElementById("localRecordCount").textContent = String(count);
        document.getElementById("pendingSyncCount").textContent = "Nedisponibil";
        document.getElementById("queueDescription").textContent = "Nu există un flux de sincronizare local → server configurat";
        const list = document.getElementById("localDataList");
        list.replaceChildren();
        if (!records.length) {
            const empty = document.createElement("div");
            empty.className = "autonomy-empty";
            empty.textContent = "Nu au fost găsite înregistrări locale cunoscute pentru profilul selectat.";
            list.append(empty);
        } else {
            records.forEach(record => {
                const row = document.createElement("div");
                row.className = "autonomy-data-row";
                const label = document.createElement("strong"); label.textContent = record.label;
                const amount = document.createElement("span"); amount.textContent = `${record.count} ${record.count === 1 ? "înregistrare" : "înregistrări"}`;
                row.append(label, amount); list.append(row);
            });
        }
        document.getElementById("exportLocalBtn").disabled = !records.length;
        document.getElementById("exportLocalBtn").title = records.length ? "Descarcă o copie JSON a datelor locale găsite" : "Nu există înregistrări locale de exportat";
    }

    renderNetworkState() {
        const apiEnabled = window.apiService?.isApiMode !== false;
        const online = navigator.onLine;
        const mode = document.getElementById("modeValue");
        mode.textContent = !apiEnabled ? "Local" : online ? "API activ" : "Fără rețea";
        document.getElementById("modeDescription").textContent = !apiEnabled ? "Modul API este dezactivat" : online ? "Dispozitivul raportează conexiune la rețea" : "Browserul raportează lipsa conexiunii";
        if (!online) this.setLink("Fără conexiune", "Browserul nu are acces la rețea. Datele locale rămân pe acest dispozitiv.", "offline");
        else if (!apiEnabled) this.setLink("Mod local", "Modul API este oprit. Activează-l pentru a verifica serverul ASTRA.", "offline");
        else if (!this.lastCheckedAt) this.setLink("Neverificat", "Apasă «Verifică legătura» pentru a testa accesul la backend.", "checking");
    }

    setLink(title, detail, state) {
        const badge = document.getElementById("connectionBadge");
        badge.textContent = title;
        badge.dataset.state = state;
        document.getElementById("connectionDetail").textContent = detail;
        document.getElementById("connectionDot").dataset.state = state;
    }

    async checkConnection({quiet = false} = {}) {
        const button = document.getElementById("syncNowBtn");
        if (!navigator.onLine) {
            this.setLink("Fără conexiune", "Browserul raportează că nu există acces la rețea.", "offline");
            this.feedback("Verificarea nu a putut porni: dispozitivul este offline.", "warning");
            return;
        }
        if (window.apiService?.isApiMode === false) {
            this.setLink("Mod local", "Activează API Mode din meniul din stânga pentru a testa backendul.", "offline");
            this.feedback("Modul API este dezactivat. Nicio înregistrare nu a fost trimisă.", "warning");
            return;
        }
        button.disabled = true;
        button.classList.add("is-loading");
        button.innerHTML = '<span aria-hidden="true">↻</span> Se verifică…';
        this.setLink("Se verifică", "Se testează răspunsul serviciului ASTRA.", "checking");
        try {
            const origin = API_BASE_URL.replace(/\/api\/v1\/?$/, "");
            const response = await fetch(`${origin}/actuator/health`, {headers: {Accept: "application/json"}, signal: AbortSignal.timeout(6000), cache: "no-store"});
            if (!response.ok) throw new Error(`Serverul a răspuns cu HTTP ${response.status}.`);
            const payload = await response.json();
            if (payload.status && payload.status !== "UP") throw new Error(`Starea backendului: ${payload.status}.`);
            this.lastCheckedAt = new Date();
            this.setLink("Server disponibil", "Backendul ASTRA a răspuns. Înregistrările locale nu au fost transferate.", "online");
            this.feedback("Legătura cu backendul funcționează. Sincronizarea automată a datelor locale nu este configurată.", "success");
            document.getElementById("syncCapability").textContent = "Backendul răspunde; datele locale rămân locale până când există un flux de sincronizare aprobat.";
            document.getElementById("lastSyncTime").textContent = this.lastCheckedAt.toLocaleTimeString("ro-RO", {hour: "2-digit", minute: "2-digit"});
        } catch (error) {
            this.lastCheckedAt = new Date();
            this.setLink("Server indisponibil", error.name === "TimeoutError" ? "Backendul nu a răspuns în 6 secunde." : error.message || "Nu s-a putut confirma răspunsul backendului.", "offline");
            this.feedback("Verifică dacă Spring Boot rulează, dacă portul API este corect și dacă serverul acceptă conexiunea.", "warning");
            document.getElementById("lastSyncTime").textContent = this.lastCheckedAt.toLocaleTimeString("ro-RO", {hour: "2-digit", minute: "2-digit"});
        } finally {
            button.disabled = false;
            button.classList.remove("is-loading");
            button.innerHTML = '<span aria-hidden="true">↻</span> Verifică legătura';
        }
    }

    feedback(message, state) {
        const node = document.getElementById("autonomyFeedback");
        node.textContent = message;
        node.dataset.state = state;
    }

    exportLocalData() {
        const records = this.getLocalRecords();
        if (!records.length) return this.feedback("Nu există înregistrări locale pentru export.", "warning");
        const payload = {exportedAt: new Date().toISOString(), astronautId: this.getAstronautId(), source: "browser-local-storage", records: records.map(({label, count, value}) => ({label, count, value}))};
        const blob = new Blob([JSON.stringify(payload, null, 2)], {type: "application/json"});
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a"); anchor.href = url; anchor.download = `astra-local-records-${this.getAstronautId()}-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.append(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
        this.feedback("Exportul JSON a fost generat pe acest dispozitiv. Fișierul nu a fost trimis la server.", "success");
    }
}

document.addEventListener("DOMContentLoaded", () => { window.offlineManager = new OfflineManager(); });
