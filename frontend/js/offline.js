class OfflineManager {
    constructor() {
        this.lastCheckedAt = null;
        this.recordPrefixes = [
            "astra_health_user_assessments_", "astra_medical_symptoms_", "astra_guided_procedures_history_",
            "astra_env_manual_logs_", "astra_sleep_logs_", "astra_exercise_logs_", "astra_smart_alerts_"
        ];
        this.recordLabels = {
            astra_health_user_assessments_: "Self-assessments",
            astra_medical_symptoms_: "Symptom log",
            astra_guided_procedures_history_: "Guided procedures history",
            astra_env_manual_logs_: "Environment log",
            astra_sleep_logs_: "Sleep log",
            astra_exercise_logs_: "Exercise log",
            astra_smart_alerts_: "Local alerts"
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
        document.getElementById("pendingSyncCount").textContent = "Unavailable";
        document.getElementById("queueDescription").textContent = "No local → server sync flow is configured";
        const list = document.getElementById("localDataList");
        list.replaceChildren();
        if (!records.length) {
            const empty = document.createElement("div");
            empty.className = "autonomy-empty";
            empty.textContent = "No known local records found for the selected profile.";
            list.append(empty);
        } else {
            records.forEach(record => {
                const row = document.createElement("div");
                row.className = "autonomy-data-row";
                const label = document.createElement("strong"); label.textContent = record.label;
                const amount = document.createElement("span"); amount.textContent = `${record.count} ${record.count === 1 ? "record" : "records"}`;
                row.append(label, amount); list.append(row);
            });
        }
        document.getElementById("exportLocalBtn").disabled = !records.length;
        document.getElementById("exportLocalBtn").title = records.length ? "Download a JSON copy of found local data" : "No local records to export";
    }

    renderNetworkState() {
        const apiEnabled = window.apiService?.isApiMode !== false;
        const online = navigator.onLine;
        const mode = document.getElementById("modeValue");
        mode.textContent = !apiEnabled ? "Local" : online ? "API active" : "Offline";
        document.getElementById("modeDescription").textContent = !apiEnabled ? "API Mode is disabled" : online ? "Device reports network connection" : "Browser reports no network connection";
        if (!online) this.setLink("Offline", "Browser has no network access. Local data remains on this device.", "offline");
        else if (!apiEnabled) this.setLink("Local mode", "API Mode is off. Enable it to verify the ASTRA server.", "offline");
        else if (!this.lastCheckedAt) this.setLink("Unverified", "Click «Check connection» to test backend access.", "checking");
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
            this.setLink("Offline", "Browser reports no network access.", "offline");
            this.feedback("Check could not start: device is offline.", "warning");
            return;
        }
        if (window.apiService?.isApiMode === false) {
            this.setLink("Local mode", "Enable API Mode from the top bar to test the backend.", "offline");
            this.feedback("API Mode is disabled. No records were sent.", "warning");
            return;
        }
        button.disabled = true;
        button.classList.add("is-loading");
        button.innerHTML = '<span aria-hidden="true">↻</span> Checking…';
        this.setLink("Checking", "Testing ASTRA service response.", "checking");
        try {
            const origin = API_BASE_URL.replace(/\/api\/v1\/?$/, "");
            const response = await fetch(`${origin}/actuator/health`, {headers: {Accept: "application/json"}, signal: AbortSignal.timeout(6000), cache: "no-store"});
            if (!response.ok) throw new Error(`Server responded with HTTP ${response.status}.`);
            const payload = await response.json();
            if (payload.status && payload.status !== "UP") throw new Error(`Backend status: ${payload.status}.`);
            this.lastCheckedAt = new Date();
            this.setLink("Server available", "ASTRA backend responded. Local records were not transferred.", "online");
            this.feedback("Backend connection is working. Automatic local data sync is not configured.", "success");
            document.getElementById("syncCapability").textContent = "Backend is responding; local data remains local until an approved sync flow is configured.";
            document.getElementById("lastSyncTime").textContent = this.lastCheckedAt.toLocaleTimeString("en-GB", {hour: "2-digit", minute: "2-digit"});
        } catch (error) {
            this.lastCheckedAt = new Date();
            this.setLink("Server unavailable", error.name === "TimeoutError" ? "Backend did not respond within 6 seconds." : error.message || "Could not confirm backend response.", "offline");
            this.feedback("Check that Spring Boot is running, the API port is correct, and the server accepts connections.", "warning");
            document.getElementById("lastSyncTime").textContent = this.lastCheckedAt.toLocaleTimeString("en-GB", {hour: "2-digit", minute: "2-digit"});
        } finally {
            button.disabled = false;
            button.classList.remove("is-loading");
            button.innerHTML = '<span aria-hidden="true">↻</span> Check connection';
        }
    }

    feedback(message, state) {
        const node = document.getElementById("autonomyFeedback");
        node.textContent = message;
        node.dataset.state = state;
    }

    exportLocalData() {
        const records = this.getLocalRecords();
        if (!records.length) return this.feedback("No local records to export.", "warning");
        const payload = {exportedAt: new Date().toISOString(), astronautId: this.getAstronautId(), source: "browser-local-storage", records: records.map(({label, count, value}) => ({label, count, value}))};
        const blob = new Blob([JSON.stringify(payload, null, 2)], {type: "application/json"});
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a"); anchor.href = url; anchor.download = `astra-local-records-${this.getAstronautId()}-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.append(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
        this.feedback("JSON export was generated on this device. The file was not sent to the server.", "success");
    }
}

document.addEventListener("DOMContentLoaded", () => { window.offlineManager = new OfflineManager(); });