// Centralized Spring Boot API client. Override the origin before loading this file with
// window.ASTRA_API_ORIGIN, or set it in localStorage as astra_api_origin.
const API_BASE_URL = (() => {
    const configured = window.ASTRA_API_ORIGIN || (() => {
        try {
            return localStorage.getItem("astra_api_origin");
        } catch (_) {
            return null;
        }
    })();
    return `${(configured || "http://localhost:8080").replace(/\/$/, "")}/api/v1`;
})();

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"}[character]));
}

class ApiService {
    constructor() {
        try {
            this.isApiMode = localStorage.getItem("astra_api_mode") !== "false";
        } catch (_) {
            this.isApiMode = true;
        }
    }

    setMode(apiMode) {
        this.isApiMode = Boolean(apiMode);
        try {
            localStorage.setItem("astra_api_mode", String(this.isApiMode));
        } catch (_) {
        }
        document.querySelectorAll("#apiModeToggle, #settingsApiToggle").forEach((toggle) => {
            toggle.checked = this.isApiMode;
        });
        window.dispatchEvent(new CustomEvent("astra:modechange", {detail: {apiMode: this.isApiMode}}));
    }

    token() {
        if (!this.isApiMode) return null;
        try {
            return window.authService?.getSession()?.accessToken || null;
        } catch (_) {
            return null;
        }
    }

    async request(path, options = {}) {
        const headers = {Accept: "application/json", ...(options.body ? {"Content-Type": "application/json"} : {}), ...options.headers};
        const token = this.token();
        if (token) headers.Authorization = `Bearer ${token}`;
        let response;
        try {
            response = await fetch(`${API_BASE_URL}${path}`, {...options, headers});
        } catch (_) {
            throw new Error("Backendul ASTRA nu este disponibil. Verifică dacă Spring Boot rulează și încearcă din nou.");
        }
        const raw = await response.text();
        let body = null;
        try {
            body = raw ? JSON.parse(raw) : null;
        } catch (_) {
            body = raw;
        }
        if (!response.ok) {
            if (response.status === 401) {
                if (!/\/auth\/(login|register)/.test(path)) {
                    if (window.authService?.handleSessionExpired) window.authService.handleSessionExpired();
                    else window.authService?.clearSession();
                }
                throw new Error("Sesiunea a expirat sau datele de autentificare sunt invalide. Autentifică-te din nou.");
            }
            if (response.status === 403) throw new Error("Nu ai permisiunea necesară pentru această acțiune.");
            const detail = body?.detail || body?.message || body?.error || (typeof body === "string" ? body : "");
            const statusMessage = response.status === 404 ? "Resursa solicitată nu există sau nu este disponibilă." :
                response.status === 409 ? "Operațiunea intră în conflict cu datele existente (de exemplu, check-in-ul a fost deja trimis)." :
                response.status >= 500 ? "Backendul a întâmpinat o eroare. Încearcă din nou mai târziu." : "";
            const error = new Error(detail || statusMessage || `Cererea a eșuat (HTTP ${response.status}).`);
            error.status = response.status;
            error.payload = body;
            throw error;
        }
        return body;
    }

    login(email, password) {
        return this.request("/auth/login", {method: "POST", body: JSON.stringify({email, password})});
    }

    registerAstronaut(data) {
        return this.request("/auth/register/astronaut", {method: "POST", body: JSON.stringify(data)});
    }

    registerDoctor(data) {
        return this.request("/auth/register/doctor", {method: "POST", body: JSON.stringify(data)});
    }

    getCrewAstronauts() {
        return this.request("/doctor/crew/astronauts");
    }

    getDoctorMonitoring() {
        return this.request("/doctors/me/monitoring");
    }

    getDoctorMetricPage(astronautId, {metricType, page = 0, size = 100, from, to} = {}) {
        const params = new URLSearchParams({page: String(page), size: String(Math.min(100, size))});
        if (metricType) params.set("metricType", metricType);
        if (from) params.set("from", from);
        if (to) params.set("to", to);
        return this.request(`/doctor/astronauts/${encodeURIComponent(astronautId)}/metrics?${params}`);
    }

    getDoctorTimelinePage(astronautId, {from, to, page = 0, size = 50, eventType} = {}) {
        const params = new URLSearchParams({page: String(page), size: String(Math.min(100, size))});
        if (from) params.set("from", from);
        if (to) params.set("to", to);
        if (eventType) params.set("eventType", eventType);
        return this.request(`/doctors/me/astronauts/${encodeURIComponent(astronautId)}/health-timeline?${params}`);
    }

    getAstronauts() {
        return this.request("/astronauts");
    }

    getAstronaut(id) {
        return this.request(`/astronauts/${encodeURIComponent(id)}`);
    }

    getMetrics(id, filters = {}) {
        const session = window.authService?.getSession();
        const basePath = session?.role === "DOCTOR"
            ? `/doctor/astronauts/${encodeURIComponent(id)}/metrics`
            : "/astronauts/me/metrics";
        const params = new URLSearchParams({page:"0",size:"100"});
        ["metricType", "source", "from", "to"].forEach(key => { if (filters[key]) params.set(key, filters[key]); });
        const loadPage = pageNumber => { params.set("page", String(pageNumber)); return this.request(`${basePath}?${params.toString()}`); };
        return loadPage(0).then(async firstPage => {
            if (Array.isArray(firstPage)) return firstPage;
            const results = [...(firstPage?.content || [])];
            const totalPages = Math.max(1, Number(firstPage?.totalPages) || 1);
            for (let pageNumber = 1; pageNumber < totalPages; pageNumber += 1) {
                const page = await loadPage(pageNumber);
                results.push(...(Array.isArray(page) ? page : (page?.content || [])));
            }
            const unique = new Map();
            results.forEach(metric => unique.set(metric.id ?? `${metric.metricType}:${metric.measuredAt}:${metric.value}`, metric));
            return [...unique.values()].sort((a, b) => new Date(b.measuredAt || b.createdAt) - new Date(a.measuredAt || a.createdAt));
        });
    }

    createMetric(id, metric) {
        return this.request("/astronauts/me/quick-updates", {
            method: "POST",
            body: JSON.stringify({
                metricType: metric.metricType,
                value: metric.value,
                unit: metric.unit,
                measuredAt: metric.measuredAt || new Date().toISOString(),
                externalReference: metric.externalReference || null
            })
        }).then(saved => {
            if (!saved || saved.id == null || saved.metricType !== metric.metricType) {
                throw new Error("Backendul nu a confirmat salvarea măsurătorii.");
            }
            return saved;
        });
    }

    saveMetric(id, metricType, value, unit) {
        return this.createMetric(id, {metricType, value, unit, measuredAt: new Date().toISOString()});
    }

    getCheckIns(date) {
        const params = new URLSearchParams({page: "0", size: "100"});
        if (date) {
            params.set("from", date);
            params.set("to", date);
        }
        return this.request(`/astronauts/me/check-ins?${params}`);
    }

    getRecentCheckIns({from, to} = {}) {
        const params = new URLSearchParams({page: "0", size: "100"});
        if (from) params.set("from", from);
        if (to) params.set("to", to);
        return this.request(`/astronauts/me/check-ins?${params}`);
    }

    getAstronautCheckIns(astronautId) {
        if (window.authService?.getSession()?.role === "DOCTOR") {
            return this.request(`/doctors/me/astronauts/${encodeURIComponent(astronautId)}/check-ins`);
        }
        return this.getCheckIns();
    }

    getExerciseSessions(astronautId) {
        if (window.authService?.getSession()?.role === "DOCTOR") {
            return this.request(`/doctors/me/astronauts/${encodeURIComponent(astronautId)}/exercise-sessions`);
        }
        return this.request("/astronauts/me/exercise-sessions");
    }

    createExerciseSession(session) {
        return this.request("/astronauts/me/exercise-sessions", {method:"POST", body:JSON.stringify(session)});
    }

    getTodayCheckIns() {
        return this.request("/astronauts/me/check-ins/today");
    }

    createCheckIn(checkIn) {
        return this.request("/astronauts/me/check-ins", {method: "POST", body: JSON.stringify(checkIn)}).then(saved => {
            window.dispatchEvent(new CustomEvent("astro:app-event", {detail: {type: "check-in-saved", id: saved?.id}}));
            return saved;
        });
    }

    getQuickUpdates({from, to} = {}) {
        const params = new URLSearchParams();
        if (from) params.set("from", from);
        if (to) params.set("to", to);
        return this.request(`/astronauts/me/quick-updates${params.size ? `?${params}` : ""}`);
    }

    createQuickUpdate(metric) {
        return this.request("/astronauts/me/quick-updates", {
            method: "POST",
            body: JSON.stringify({
                metricType: metric.metricType,
                value: metric.value,
                unit: metric.unit,
                measuredAt: metric.measuredAt || new Date().toISOString(),
                externalReference: metric.externalReference || null
            })
        }).then(saved => {
            window.dispatchEvent(new CustomEvent("astro:app-event", {detail: {type: "measurement-saved", id: saved?.id}}));
            return saved;
        });
    }

    getDoctorAlerts(status) {
        const query = status ? `?status=${encodeURIComponent(status)}` : "";
        return this.request(`/doctor/alerts${query}`);
    }

    getAstronautAlerts() {
        return this.request("/astronauts/me/alerts");
    }

    analyticsPath(resource, astronautId) {
        const isDoctor = window.authService?.getSession()?.role === "DOCTOR";
        return isDoctor
            ? `/doctors/me/astronauts/${encodeURIComponent(astronautId)}/${resource}`
            : `/astronauts/me/${resource}`;
    }

    getHealthSummary(astronautId) {
        return this.request(this.analyticsPath("health-summary", astronautId));
    }

    getNasaEvents({type, from, to} = {}) {
        const params = new URLSearchParams();
        if (type) params.set("type", type);
        if (from) params.set("from", from);
        if (to) params.set("to", to);
        return this.request(`/nasa/events${params.size ? `?${params}` : ""}`);
    }

    getNasaStudies({q, category, mission, page = 0, size = 50} = {}) {
        const params = new URLSearchParams({page: String(page), size: String(Math.min(100, size))});
        if (q) params.set("q", q);
        if (category) params.set("category", category);
        if (mission) params.set("mission", mission);
        return this.request(`/nasa/studies?${params}`);
    }

    getNasaSyncStatus(source) { return this.request(`/nasa/sync-status/${encodeURIComponent(source)}`); }

    getNasaReferences() { return this.request("/nasa/references"); }

    syncNasa(source) {
        if (window.authService?.getSession()?.role !== "DOCTOR") throw new Error("Sincronizarea manuală este disponibilă medicilor autentificați.");
        return this.request(`/doctors/me/nasa/sync/${encodeURIComponent(source.toLowerCase())}`, {method: "POST"});
    }

    async getHealthTrends(astronautId, {from, to, metricType, pageSize = 100} = {}) {
        const params = new URLSearchParams({range: "custom", from, to, page: "0", size: String(Math.min(100, pageSize))});
        if (metricType) params.set("metricType", metricType);
        const path = this.analyticsPath("health-trends", astronautId);
        const first = await this.request(`${path}?${params}`);
        const history = [...(first?.history || [])];
        for (let page = 1; page < (Number(first?.totalPages) || 1); page += 1) {
            params.set("page", String(page));
            const next = await this.request(`${path}?${params}`);
            history.push(...(next?.history || []));
        }
        return {...first, history};
    }

    getHealthPatterns(astronautId) {
        return this.request(this.analyticsPath("health-patterns", astronautId));
    }

    async getHealthTimeline(astronautId, {from, to, pageSize = 100} = {}) {
        const path = this.analyticsPath("health-timeline", astronautId);
        const params = new URLSearchParams({page: "0", size: String(Math.min(100, pageSize))});
        if (from) params.set("from", from);
        if (to) params.set("to", to);
        const first = await this.request(`${path}?${params}`);
        const items = [...(first?.items || [])];
        for (let page = 1; page < (Number(first?.totalPages) || 1); page += 1) {
            params.set("page", String(page));
            const next = await this.request(`${path}?${params}`);
            items.push(...(next?.items || []));
        }
        return {...first, items};
    }

    acknowledgeDoctorAlert(alertId) {
        return this.request(`/doctor/alerts/${encodeURIComponent(alertId)}/acknowledge`, {method: "PATCH"});
    }

    resolveDoctorAlert(alertId) {
        return this.request(`/doctor/alerts/${encodeURIComponent(alertId)}/resolve`, {method: "PATCH"});
    }

    getExerciseSessions({from, to} = {}) {
        const params = new URLSearchParams();
        if (from) params.set("from", from);
        if (to) params.set("to", to);
        const query = params.size ? `?${params.toString()}` : "";
        return this.request(`/astronauts/me/exercise-sessions${query}`);
    }

    getExerciseStatistics() {
        return this.request("/astronauts/me/exercise-sessions/statistics");
    }

    getExerciseSession(id) {
        return this.request(`/astronauts/me/exercise-sessions/${encodeURIComponent(id)}`);
    }

    createExerciseSession(session) {
        return this.request("/astronauts/me/exercise-sessions", {
            method: "POST",
            body: JSON.stringify(session)
        }).then(saved => {
            window.dispatchEvent(new CustomEvent("astro:app-event", {detail: {type: "exercise-saved", id: saved?.id}}));
            return saved;
        });
    }

    generateAIInsight(metricId) {
        return this.request(`/astronauts/me/metrics/${encodeURIComponent(metricId)}/ai-insight`, {method: "POST"});
    }

    reportAISymptom(report) { return this.request("/astronauts/me/ai/symptoms", {method: "POST", body: JSON.stringify(report)}); }
    getAISymptoms() { return this.request("/astronauts/me/ai/symptoms"); }
    getAITrends() { return this.request("/astronauts/me/ai/trends"); }
    getAIDailySummaries() { return this.request("/astronauts/me/ai/summaries"); }
    generateAIDailySummary(date) { return this.request(`/astronauts/me/ai/summaries/generate${date ? `?date=${encodeURIComponent(date)}` : ""}`, {method: "POST"}); }
    getAIAssistantHistory() { return this.request("/astronauts/me/ai/assistant/messages"); }
    sendAIAssistantMessage(content) { return this.request("/astronauts/me/ai/assistant/messages", {method: "POST", body: JSON.stringify({content})}); }
    getAIVoiceStatus() { return this.request("/astronauts/me/ai/voice/status"); }
    async sendAIVoiceMessage(blob, signal) {
        const form = new FormData();
        const extension = blob.type.includes("mp4") ? "m4a" : blob.type.includes("ogg") ? "ogg" : blob.type.includes("wav") ? "wav" : "webm";
        form.append("audio", blob, `astro-voice.${extension}`);
        const headers = {Accept: "application/json"};
        const token = this.token();
        if (token) headers.Authorization = `Bearer ${token}`;
        let response;
        try {
            response = await fetch(`${API_BASE_URL}/astronauts/me/ai/assistant/voice`, {method: "POST", headers, body: form, signal});
        } catch (error) {
            if (error?.name === "AbortError") throw error;
            throw new Error("Backendul ASTRA nu este disponibil. Verifică dacă Spring Boot rulează și încearcă din nou.");
        }
        const raw = await response.text();
        let body = null;
        try { body = raw ? JSON.parse(raw) : null; } catch (_) { body = raw; }
        if (!response.ok) {
            if (response.status === 401) {
                if (window.authService?.handleSessionExpired) window.authService.handleSessionExpired();
                else window.authService?.clearSession();
                throw new Error("Sesiunea a expirat. Autentifică-te din nou.");
            }
            if (response.status === 403) throw new Error("Vocea ASTRO este disponibilă doar în contul unui astronaut.");
            throw new Error(body?.detail || body?.message || body?.error || `Cererea vocală a eșuat (HTTP ${response.status}).`);
        }
        return body;
    }
    getAICareInstructions() { return this.request("/astronauts/me/ai/instructions"); }
    completeAICareInstruction(id) { return this.request(`/astronauts/me/ai/instructions/${encodeURIComponent(id)}/complete`, {method: "POST"}); }
    getDoctorAIOverview() { return this.request("/doctors/me/ai/overview"); }
    getDoctorAIInstructions(astronautId) { return this.request(`/doctors/me/ai/astronauts/${encodeURIComponent(astronautId)}/instructions`); }
    createDoctorAIInstruction(astronautId, instruction) { return this.request(`/doctors/me/ai/astronauts/${encodeURIComponent(astronautId)}/instructions`, {method: "POST", body: JSON.stringify(instruction)}); }
    confirmDoctorAIInstruction(id) { return this.request(`/doctors/me/ai/instructions/${encodeURIComponent(id)}/confirm`, {method: "POST"}); }
    cancelDoctorAIInstruction(id) { return this.request(`/doctors/me/ai/instructions/${encodeURIComponent(id)}/cancel`, {method: "POST"}); }

    chatBasePath() {
        return window.authService?.getCurrentUser()?.role === "DOCTOR"
            ? "/doctors/me/conversations"
            : "/astronauts/me/conversations";
    }

    getConversations() { return this.request(this.chatBasePath()); }

    openConversation(personId) {
        const isDoctor = window.authService?.getCurrentUser()?.role === "DOCTOR";
        return this.request(`${this.chatBasePath()}/with-${isDoctor ? "astronaut" : "doctor"}/${encodeURIComponent(personId)}`, {method: "POST"});
    }

    getMessages(conversationId, page = 0, size = 50) {
        return this.request(`${this.chatBasePath()}/${encodeURIComponent(conversationId)}/messages?page=${page}&size=${size}`);
    }

    sendMessage(conversationId, content) {
        return this.request(`${this.chatBasePath()}/${encodeURIComponent(conversationId)}/messages`, {method: "POST", body: JSON.stringify({content})});
    }

    markConversationRead(conversationId) {
        return this.request(`${this.chatBasePath()}/${encodeURIComponent(conversationId)}/read`, {method: "PATCH"});
    }

    async getVitals(astronautId) {
        return (await this.getMetrics(astronautId)).slice(0, 30);
    }

    async getHistory(astronautId) {
        return this.getMetrics(astronautId);
    }

    async postVitals(astronautId, metric) {
        return this.createMetric(astronautId, metric);
    }
}

window.apiService = new ApiService();
document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("#apiModeToggle, #settingsApiToggle").forEach((toggle) => {
        toggle.checked = window.apiService.isApiMode;
        toggle.addEventListener("change", () => window.apiService.setMode(toggle.checked));
    });
});
