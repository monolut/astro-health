class LoneWolfProtocol {
    constructor() {
        this.user = window.authService?.getCurrentUser?.();
        this.isDoctor = window.authService?.isDoctor?.(this.user) || this.user?.role === "DOCTOR";
        this.isCommander = this.user?.role === "MISSION_COMMANDER";

        document.getElementById("lwpCrew").insertAdjacentHTML(
            "beforebegin",
            '<div id="lwpSummary" class="lwp-summary"></div><div id="lwpHealthTrends" class="lwp-health-trends"></div><div id="lwpAlerts" class="lwp-alerts"></div>'
        );
        document.getElementById("lwpEvents").insertAdjacentHTML(
            "beforebegin",
            '<form id="lwpQualificationForm" class="lwp-form"><label>Verify crew qualification<select name="astronautId" required></select></label><label>Qualification<input name="qualification" maxlength="100" required placeholder="e.g. EVA"></label><label>Expires at<input name="expiresAt" type="datetime-local"></label><button class="medical-button" type="submit">Record verified qualification</button></form>'
        );

        document.getElementById("lwpEventForm").hidden = !this.isDoctor;
        document.getElementById("lwpQualificationForm").hidden = !this.isDoctor;
        document.getElementById("lwpTaskForm").hidden = !this.isCommander;
        document.getElementById("lwpGenerate").hidden = !this.isCommander;

        if (this.isCommander) {
            const legacy = document.querySelector(".medical-content > .medical-card");
            if (legacy) legacy.hidden = true;
            document.querySelector(".medical-content > .medical-muted")?.setAttribute("hidden", "");
            document.getElementById("monitorStatus").hidden = true;
        }

        this.bind();
        this.load();
    }

    bind() {
        document.getElementById("lwpRefresh").onclick = () => this.load();
        document.getElementById("lwpEventForm").onsubmit = e => this.submit(e, "/crew/medical-events", "Medical event registered.");
        document.getElementById("lwpTaskForm").onsubmit = e => this.submit(e, "/crew/tasks", "Task added.");
        document.getElementById("lwpQualificationForm").onsubmit = e => this.submitQualification(e);
        document.getElementById("lwpGenerate").onclick = () => this.generate();
    }

    async request(path, options = {}) {
        if (!window.apiService?.isApiMode) throw new Error("Lone Wolf Protocol requires authenticated API mode.");
        return window.apiService.request(path, options);
    }

    async load(message = "") {
        const note = document.getElementById("lwpNotice");
        try {
            const data = await this.request("/crew/operational-overview");
            try {
                data.aiContext = await this.request("/crew/ai/context-summary");
            } catch (_) {}
            this.data = data;
            this.render(data);
            note.className = "medical-notice";
            note.textContent = message || "Operational overview loaded from the authorized crew API. Missing or older than 24-hour health data is treated as unavailable.";
        } catch (e) {
            note.className = "medical-notice warning";
            note.textContent = `Protocol data unavailable: ${e.message}`;
        }
    }

    render(data) {
        const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));

        document.getElementById("lwpSummary").innerHTML = `
            <article><small>Total crew</small><strong>${esc(data.counts.total)}</strong></article>
            <article><small>Available</small><strong>${esc(data.counts.available)}</strong></article>
            <article><small>Medically restricted</small><strong>${esc(data.counts.restricted)}</strong></article>
            <article><small>Operational risk</small><strong>${esc(data.operationalRisk.replaceAll("_", " "))}</strong></article>
            <article><small>Last health sync</small><strong>${data.lastHealthSync ? new Date(data.lastHealthSync).toLocaleString("en-GB") : "Not available"}</strong></article>
            <article><small>AI Engine</small><strong>${esc(data.aiContext?.providerStatus || "Provider status unavailable")}</strong></article>
        `;

        document.getElementById("lwpHealthTrends").innerHTML = (data.aiContext?.crew || []).map(m => {
            const h = m.healthSignals || {}, heart = h.HEART_RATE || {}, fatigue = h.FATIGUE_LEVEL || {}, sleep = h.SLEEP_DURATION || {}, stress = h.STRESS_LEVEL || {};
            const trend = (s) => s.latest == null
                ? "Not available"
                : `${esc(s.latest)} ${esc(s.unit)}${s.sevenDayAverage != null ? ` · 7d avg ${esc(s.sevenDayAverage)}` : ""}${s.baselineAverage != null ? ` · baseline ${esc(s.baselineAverage)}` : ""}${s.fresh ? "" : " · stale"}`;

            return `<article>
                <strong>${esc(m.name)}</strong>
                ${this.isDoctor
                ? `<span>Heart rate: ${trend(heart)}</span><span>Fatigue: ${trend(fatigue)}</span><span>Sleep: ${trend(sleep)}</span><span>Stress: ${trend(stress)}</span>`
                : `<span>Fatigue indicator: ${trend(fatigue)}</span><span>Sleep indicator: ${trend(sleep)}</span>`
            }
                <small>${m.dataGaps?.length ? `Data gaps: ${esc(m.dataGaps.join(", "))}` : "No flagged data gaps"}</small>
            </article>`;
        }).join("");

        document.getElementById("lwpAlerts").innerHTML = (data.alerts || [])
            .filter(a => a.status !== "RESOLVED")
            .map(a => `<div class="lwp-alert ${esc(a.severity.toLowerCase())}">
                <strong>${esc(a.title)}</strong>
                <span>${esc(a.description)}</span>
                <span>${esc(a.severity)} · ${esc(a.status)}</span>
                ${a.status === "OPEN" ? `<button class="medical-button" data-alert-ack="${a.id}" type="button">Acknowledge</button>` : ""}
            </div>`).join("");

        document.querySelectorAll("[data-alert-ack]").forEach(b => b.onclick = async () => {
            try {
                await this.request(`/crew/alerts/${b.dataset.alertAck}/acknowledge`, {method: "PATCH"});
                await this.load("Alert acknowledged.");
            } catch (e) {
                this.message(e.message, true);
            }
        });

        document.getElementById("lwpCrew").innerHTML = (data.crew || []).map(p => `
            <article class="lwp-person">
                <strong>${esc(p.name)}</strong>
                <span class="lwp-pill">${esc(p.operationalStatus.replaceAll("_", " "))}</span>
                <span>Health data: ${esc(p.healthStatus.replaceAll("_", " "))}</span>
                <span>Fatigue: ${p.fatigue == null ? "Not available" : esc(p.fatigue)} ${p.fatigueDataFresh ? "· current" : "· stale or missing"}</span>
                <span>Sleep: ${p.sleepHours == null ? "Not available" : `${esc(p.sleepHours)} h`}</span>
                <span>Active workload: ${esc(p.workloadHours)} h</span>
                <small>Verified qualifications: ${p.qualifications.length ? esc(p.qualifications.join(", ")) : "None recorded"}</small>
                <small>Assessment ${esc(p.assessmentCompleteness.toLowerCase())} · latest health ${p.latestHealthAt ? new Date(p.latestHealthAt).toLocaleString("en-GB") : "not available"}</small>
            </article>
        `).join("") || "<p>No authorized crew roster is available.</p>";

        const selects = [...document.querySelectorAll('#lwpEventForm [name="astronautId"],#lwpTaskForm [name="astronautId"],#lwpQualificationForm [name="astronautId"]')];
        selects.forEach((select, index) => {
            const value = select.value;
            select.innerHTML = (index === 1 ? '<option value="">Unassigned</option>' : "") + (data.crew || []).map(p => `<option value="${esc(p.astronautId)}">${esc(p.name)}</option>`).join("");
            if (value) select.value = value;
        });

        document.getElementById("lwpTasks").innerHTML = (data.tasks || []).map(t => `
            <div class="lwp-row">
                <strong>${esc(t.title)}</strong>
                <span>${esc(t.priority)} · ${esc(t.estimatedHours)} h · ${t.astronautId ? esc((data.crew.find(p => p.astronautId === t.astronautId) || {}).name || "Assigned") : "Unassigned"} · ${esc(t.status)}</span>
                ${t.requiredQualification ? `<small>Qualification: ${esc(t.requiredQualification)}</small>` : ""}
                ${this.isCommander && t.status === "ACTIVE" ? `
                    <div class="lwp-task-actions">
                        <select aria-label="Assign ${esc(t.title)}" data-task-assignee="${t.id}">
                            <option value="">Select eligible astronaut</option>
                            ${data.crew.map(p => `<option value="${esc(p.astronautId)}">${esc(p.name)}</option>`).join("")}
                        </select>
                        <button class="medical-button" data-task-assign="${t.id}" type="button">Assign safely</button>
                        <button class="medical-button" data-task-complete="${t.id}" type="button">Mark complete</button>
                    </div>` : ""}
            </div>
        `).join("") || "<p>No operational tasks recorded.</p>";

        document.querySelectorAll("[data-task-complete]").forEach(b => b.onclick = async () => {
            try {
                await this.request(`/crew/tasks/${b.dataset.taskComplete}`, {method: "PATCH", body: JSON.stringify({status: "COMPLETED"})});
                await this.load("Task marked complete.");
            } catch (e) {
                this.message(e.message, true);
            }
        });

        document.querySelectorAll("[data-task-assign]").forEach(b => b.onclick = async () => {
            const select = document.querySelector(`[data-task-assignee="${b.dataset.taskAssign}"]`);
            if (!select.value) {
                this.message("Select an astronaut before assigning the task.", true);
                return;
            }
            try {
                await this.request(`/crew/tasks/${b.dataset.taskAssign}/assign`, {method: "PATCH", body: JSON.stringify({astronautId: Number(select.value)})});
                await this.load("Task assigned after health, qualification, availability, and workload checks.");
            } catch (e) {
                this.message(e.message, true);
            }
        });

        document.getElementById("lwpEvents").innerHTML = (data.medicalEvents || []).map(ev => `
            <div class="lwp-row">
                <strong>${esc(ev.astronautName)} · ${esc(ev.reason.replaceAll("_", " "))}</strong>
                <span>${esc(ev.severity)} · ${esc(ev.status)}</span>
                ${ev.operationalRestrictions ? `<small>Restrictions: ${esc(ev.operationalRestrictions)}</small>` : ""}
                ${this.isDoctor ? `<button class="medical-button" data-resolve="${ev.id}" type="button">Resolve event</button>` : ""}
            </div>
        `).join("") || "<p>No active unavailability events.</p>";

        document.querySelectorAll("[data-resolve]").forEach(b => b.onclick = async () => {
            try {
                await this.request(`/crew/medical-events/${b.dataset.resolve}/resolve`, {method: "PATCH"});
                await this.load("Event resolved.");
            } catch (e) {
                this.message(e.message, true);
            }
        });

        if (data.latestSchedule) this.showSchedule(data.latestSchedule);
    }

    async submit(event, path, message) {
        event.preventDefault();
        const form = event.currentTarget;
        const values = Object.fromEntries(new FormData(form));

        if (values.startsAt) values.startsAt = new Date(values.startsAt).toISOString();
        if (values.expectedRecoveryAt) values.expectedRecoveryAt = new Date(values.expectedRecoveryAt).toISOString();
        else delete values.expectedRecoveryAt;
        if (values.deadlineAt) values.deadlineAt = new Date(values.deadlineAt).toISOString();
        else delete values.deadlineAt;
        if (values.dependencies !== undefined) values.dependencies = values.dependencies.split(",").map(x => Number(x.trim())).filter(Number.isSafeInteger);
        if (values.reassignmentPermitted !== undefined) values.reassignmentPermitted = values.reassignmentPermitted === "true";
        if (values.postponementPermitted !== undefined) values.postponementPermitted = values.postponementPermitted === "true";
        if (values.astronautId === "") delete values.astronautId;

        try {
            await this.request(path, {method: "POST", body: JSON.stringify(values)});
            form.reset();
            await this.load(message);
        } catch (e) {
            this.message(e.message, true);
        }
    }

    async submitQualification(event) {
        event.preventDefault();
        const form = event.currentTarget;
        const values = Object.fromEntries(new FormData(form));
        values.expiresAt = values.expiresAt ? new Date(values.expiresAt).toISOString() : null;

        try {
            await this.request(`/crew/astronauts/${encodeURIComponent(values.astronautId)}/qualifications`, {
                method: "POST",
                body: JSON.stringify({qualification: values.qualification, expiresAt: values.expiresAt})
            });
            form.reset();
            await this.load("Verified qualification recorded.");
        } catch (e) {
            this.message(e.message, true);
        }
    }

    async generate() {
        try {
            const proposal = await this.request("/crew/optimization/generate", {method: "POST", body: "{}"});
            this.showSchedule(proposal);
            this.message("Proposal generated. Review its risks and assignments before approval.");
        } catch (e) {
            this.message(e.message, true);
        }
    }

    showSchedule(s) {
        const target = document.getElementById("lwpSchedule");
        const crew = this.data?.crew || [];
        const tasks = this.data?.tasks || [];
        const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));

        target.innerHTML = `
            <div class="lwp-row">
                <strong>Proposal #${s.id} · ${esc(s.status)}</strong>
                <p>${esc(s.explanation)}</p>
                ${Object.entries(s.assignments || {}).map(([taskId, ids]) => {
            const task = tasks.find(t => t.id === Number(taskId));
            const personName = id => (crew.find(p => p.astronautId === Number(id)) || {}).name || `Astronaut ${id}`;
            const before = task?.astronautId ? personName(task.astronautId) : "Unassigned";
            const after = (ids || []).map(personName).join(", ") || "No safe assignment";
            return `<div><strong>${esc(task?.title || `Task ${taskId}`)}</strong><br>Before: ${esc(before)} → After: ${esc(after)}</div>`;
        }).join("")}
                ${s.status === "PROPOSED" && this.isCommander ? `<button class="medical-button" data-approve="${s.id}" type="button">Approve</button><button class="medical-button" data-reject="${s.id}" type="button">Reject</button>` : ""}
            </div>
        `;

        target.querySelector("[data-approve]")?.addEventListener("click", () => this.review(s.id, "approve"));
        target.querySelector("[data-reject]")?.addEventListener("click", () => this.review(s.id, "reject"));
    }

    async review(id, action) {
        try {
            const s = await this.request(`/crew/schedules/${id}/${action}`, {method: "POST", body: "{}"});
            await this.load(`Schedule ${s.status.toLowerCase()}.`);
            this.showSchedule(s);
        } catch (e) {
            this.message(e.message, true);
        }
    }

    message(text, error = false) {
        const n = document.getElementById("lwpNotice");
        n.className = `medical-notice${error ? " warning" : ""}`;
        n.textContent = text;
    }
}

document.addEventListener("DOMContentLoaded", () => {
    window.loneWolfProtocol = new LoneWolfProtocol();
});