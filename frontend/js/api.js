// Centralized Spring Boot API client. Override the origin before loading this file with
// window.ASTRA_API_ORIGIN, or set it in localStorage as astra_api_origin.
const API_BASE_URL = (() => {
    const configured = window.ASTRA_API_ORIGIN || (() => { try { return localStorage.getItem("astra_api_origin"); } catch (_) { return null; } })();
    return `${(configured || "http://localhost:8080").replace(/\/$/, "")}/api/v1`;
})();

class ApiService {
    constructor() {
        try { this.isApiMode = localStorage.getItem("astra_api_mode") !== "false"; }
        catch (_) { this.isApiMode = true; }
    }

    setMode(apiMode) {
        this.isApiMode = Boolean(apiMode);
        try { localStorage.setItem("astra_api_mode", String(this.isApiMode)); } catch (_) {}
        document.querySelectorAll("#apiModeToggle, #settingsApiToggle").forEach((toggle) => { toggle.checked = this.isApiMode; });
        window.dispatchEvent(new CustomEvent("astra:modechange", { detail: { apiMode: this.isApiMode } }));
    }

    token() {
        try { return JSON.parse(localStorage.getItem("astra_current_session") || "null")?.accessToken || null; }
        catch (_) { return null; }
    }

    async request(path, options = {}) {
        const headers = { Accept: "application/json", ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers };
        const token = this.token();
        if (token) headers.Authorization = `Bearer ${token}`;
        let response;
        try { response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers }); }
        catch (_) { throw new Error("Backendul ASTRA nu este disponibil. Verifică dacă Spring Boot rulează și încearcă din nou."); }
        const raw = await response.text();
        let body = null;
        try { body = raw ? JSON.parse(raw) : null; } catch (_) { body = raw; }
        if (!response.ok) {
            if (response.status === 401) throw new Error("Sesiunea a expirat sau datele de autentificare sunt invalide. Autentifică-te din nou.");
            if (response.status === 403) throw new Error("Nu ai permisiunea necesară pentru această acțiune.");
            const detail = body?.detail || body?.message || body?.error || (typeof body === "string" ? body : "");
            throw new Error(detail || `Cererea a eșuat (HTTP ${response.status}).`);
        }
        return body;
    }

    login(email, password) { return this.request("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }); }
    registerAstronaut(data) { return this.request("/auth/register/astronaut", { method: "POST", body: JSON.stringify(data) }); }
    getAstronauts() { return this.request("/astronauts"); }
    getAstronaut(id) { return this.request(`/astronauts/${encodeURIComponent(id)}`); }
    getMetrics(id) { return this.request(`/astronauts/${encodeURIComponent(id)}/metrics`); }
    createMetric(id, metric) { return this.request(`/astronauts/${encodeURIComponent(id)}/metrics`, { method: "POST", body: JSON.stringify(metric) }); }
    getCheckIns(date) { return this.request(`/astronauts/me/check-ins?date=${encodeURIComponent(date)}`); }
    getTodayCheckIns() { return this.request("/astronauts/me/check-ins/today"); }

    async getVitals(astronautId) { return (await this.getMetrics(astronautId)).slice(0, 30); }
    async getHistory(astronautId) { return this.getMetrics(astronautId); }
    async postVitals(astronautId, metric) { return this.createMetric(astronautId, metric); }
}

window.apiService = new ApiService();
document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("#apiModeToggle, #settingsApiToggle").forEach((toggle) => {
        toggle.checked = window.apiService.isApiMode;
        toggle.addEventListener("change", () => window.apiService.setMode(toggle.checked));
    });
});
