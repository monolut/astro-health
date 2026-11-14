class AstroCompanion {
    constructor() {
        this.root = document.createElement("div");
        this.root.id = "astro-companion";
        this.root.className = "astro-companion";
        this.root.dataset.state = "idle";
        this.root.innerHTML = `<button type="button" class="astro-trigger" aria-label="Open ASTRO assistant" aria-expanded="false">${window.AstroCharacter.markup()}<span class="astro-trigger__pulse" aria-hidden="true"></span></button>${window.AstroSpeechBubble.markup()}${window.AstroAssistantPanel.markup()}`;
        this.storagePrefix = `astro_companion_${window.authService?.getCurrentUser()?.astronautId || "astronaut"}`;
        this.preferences = this.loadPreferences();
        this.position = this.loadPosition();
        if (!this.preferences.locked || this.positionHasCollision()) this.position = this.findSafePosition();
        this.applyPosition();
        document.body.appendChild(this.root);
        this.setState = this.setState.bind(this);
        this.bubble = new window.AstroSpeechBubble(this.root, this.setState);
        this.events = new window.AstroEventController(window.apiService);
        this.panel = new window.AstroAssistantPanel(this.root, {
            setState: this.setState,
            getNotifications: () => this.events.notifications,
            onPreferenceChange: (key, value) => this.updatePreference(key, value)
        });
        this.panel.syncPreferences(this.preferences);
        this.bind();
        this.updateEnabled();
        if (window.apiService?.isApiMode && window.apiService.token()) this.events.start();
        if (this.preferences.greetings && !this.sessionGreeted()) {
            this.sessionMarkGreeted();
            this.setState("greeting");
            this.bubble.show("Hello. I’m ASTRO, your onboard health companion.", {state: "greeting"});
        }
        window.astroCompanion = this;
        window.astroCompanionLoading = false;
    }
    loadPreferences() {
        try { return {...{enabled: true, roaming: true, greetings: true, locked: false}, ...JSON.parse(localStorage.getItem(`${this.storagePrefix}_preferences`) || "{}")}; }
        catch (_) { return {enabled: true, roaming: true, greetings: true, locked: false}; }
    }
    savePreferences() { try { localStorage.setItem(`${this.storagePrefix}_preferences`, JSON.stringify(this.preferences)); } catch (_) { } }
    loadPosition() {
        try { const p = JSON.parse(localStorage.getItem(`${this.storagePrefix}_position`) || "null"); if (Number.isFinite(p?.x) && Number.isFinite(p?.y)) return {x:p.x, y:p.y}; }
        catch (_) { }
        return {x: Math.max(12, innerWidth - 142), y: Math.max(96, innerHeight - 166)};
    }
    positionHasCollision() {
        const size = this.dimensions();
        const candidate = {left:this.position.x, top:this.position.y, right:this.position.x+size.width, bottom:this.position.y+size.height};
        return [...document.querySelectorAll("button, a[href], input, select, textarea, canvas, [role='button'], h1, h2, h3, p, section, article, .panel-box, .card, .metric-card")]
            .filter(node => !node.closest("#astro-companion") && node.getClientRects().length)
            .some(node => { const rect=node.getBoundingClientRect(); return Math.max(0,Math.min(candidate.right,rect.right)-Math.max(candidate.left,rect.left))*Math.max(0,Math.min(candidate.bottom,rect.bottom)-Math.max(candidate.top,rect.top))>80; });
    }
    findSafePosition() {
        const size = this.dimensions();
        const controlRects = [...document.querySelectorAll("button, a[href], input, select, textarea, canvas, [role='button']")]
            .filter(node => !node.closest("#astro-companion") && node.getClientRects().length)
            .map(node => node.getBoundingClientRect());
        const x = Math.max(8, innerWidth - size.width - 12);
        const yCandidates = [];
        for (let y = Math.max(76, innerHeight - size.height - 24); y >= 82; y -= 56) yCandidates.push(y);
        if (!yCandidates.length) yCandidates.push(Math.max(76, innerHeight - size.height));
        let best = null;
        for (const y of yCandidates) {
            const rect = {left:x, top:y, right:x + size.width, bottom:y + size.height};
            const collision = controlRects.reduce((total, c) => {
                const area = Math.max(0, Math.min(rect.right,c.right)-Math.max(rect.left,c.left)) * Math.max(0, Math.min(rect.bottom,c.bottom)-Math.max(rect.top,c.top));
                return total + area;
            }, 0);
            const distanceFromPreferred = Math.abs((innerHeight - size.height - 24) - y) * .012;
            const score = collision + distanceFromPreferred;
            if (!best || score < best.score) best = {x,y,score};
        }
        return {x, y:best?.y ?? Math.max(76, innerHeight-size.height-24)};
    }
    savePosition() { try { localStorage.setItem(`${this.storagePrefix}_position`, JSON.stringify(this.position)); } catch (_) { } }
    dimensions() { return innerWidth <= 700 ? {width:94,height:116} : {width:124,height:150}; }
    applyPosition() {
        const size = this.dimensions();
        this.position.x = Math.min(Math.max(8, this.position.x), Math.max(8, innerWidth - size.width));
        this.position.y = Math.min(Math.max(76, this.position.y), Math.max(76, innerHeight - size.height));
        this.root.style.transform = `translate3d(${this.position.x}px, ${this.position.y}px, 0)`;
        this.root.dataset.side = this.position.x > innerWidth / 2 ? "right" : "left";
        this.root.dataset.vertical = this.position.y > innerHeight / 2 ? "bottom" : "top";
    }
    bind() {
        const trigger = this.root.querySelector(".astro-trigger");
        trigger.addEventListener("click", () => {
            if (this.dragged) { this.dragged = false; return; }
            this.togglePanel();
        });
        trigger.addEventListener("pointerdown", event => this.startDrag(event));
        window.addEventListener("pointermove", event => this.moveDrag(event));
        window.addEventListener("pointerup", () => this.endDrag());
        window.addEventListener("resize", () => this.applyPosition());
        window.addEventListener("astro:minimize", () => this.minimize());
        window.addEventListener("astro:notification", event => this.handleNotification(event.detail));
        window.addEventListener("astro:speech", event => { if (event.detail?.text && this.preferences.enabled && !this.root.classList.contains("astro-panel-open")) this.bubble.show(event.detail.text, {state:event.detail.state || "talking"}); });
        window.addEventListener("astro:bubble-dismiss", () => { this.activeCritical = null; this.root.classList.remove("astro-alert-active"); if (this.root.dataset.state === "alert") this.root.dataset.state = "concerned"; });
        window.addEventListener("astro:panel-close", () => { this.root.classList.remove("astro-panel-open"); this.root.querySelector(".astro-trigger").setAttribute("aria-expanded", "false"); if (this.root.dataset.state !== "alert") this.setState("idle"); });
        this.events.addEventListener("notification", event => this.handleNotification(event.detail));
        this.events.addEventListener("snapshot", event => {
            if (!this.panel.node.hidden) this.panel.renderNotifications(this.events.notifications);
            const hasImportant = (event.detail.alerts || []).some(alert => alert.source !== "SIMULATED" && ["CRITICAL", "HIGH"].includes(alert.severity) && alert.status !== "RESOLVED");
            if (!hasImportant && this.root.dataset.state === "alert") { this.activeCritical = null; this.root.classList.remove("astro-alert-active"); this.bubble.hide(); this.setState("idle"); }
        });
        this.events.addEventListener("unavailable", () => {
            if (!this.root.classList.contains("astro-panel-open")) return;
            this.bubble.show("I can’t connect to the health records right now. Check the backend connection.", {state:"concerned"});
        });
        window.addEventListener("storage", event => { if (event.key === `${this.storagePrefix}_preferences`) { this.preferences = this.loadPreferences(); this.panel.syncPreferences(this.preferences); this.updateEnabled(); } });
        window.addEventListener("astra:modechange", () => { if (this.preferences.enabled && window.apiService?.isApiMode && window.apiService.token()) this.events.start(); else this.events.stop(); });
        document.addEventListener("visibilitychange", () => {
            if (document.hidden) { if (!this.activeCritical) this.setState("sleeping"); }
            else if (this.activeCritical) this.setState("alert");
            else if (!this.root.classList.contains("astro-panel-open")) this.setState("idle");
            this.updateRoamingTimer();
        });
        this.updateRoamingTimer();
    }
    sessionGreeted() { try { return sessionStorage.getItem(`${this.storagePrefix}_greeted`) === "true"; } catch (_) { return false; } }
    sessionMarkGreeted() { try { sessionStorage.setItem(`${this.storagePrefix}_greeted`, "true"); } catch (_) { } }
    setState(state) {
        if (this.root.dataset.state === "alert" && !["alert", "sleeping"].includes(state)) return;
        this.root.dataset.state = state;
        if (this.roamTimer !== undefined) this.updateRoamingTimer();
    }
    togglePanel() {
        if (this.panel.node.hidden) {
            this.root.classList.add("astro-panel-open"); this.root.querySelector(".astro-trigger").setAttribute("aria-expanded", "true");
            this.root.classList.remove("is-minimized");
            this.panel.open();
            if (this.preferences.enabled) {
                this.setState("listening");
                if (!this.activeCritical) this.bubble.hide();
            } else this.setState("sleeping");
        } else this.minimize();
    }
    minimize() {
        this.panel.close(); this.root.classList.remove("astro-panel-open");
        this.root.querySelector(".astro-trigger").setAttribute("aria-expanded", "false");
        this.root.classList.add("is-minimized");
        if (this.root.dataset.state !== "alert") this.bubble.hide();
        else this.root.classList.add("astro-alert-active");
        if (this.root.dataset.state !== "alert") this.setState("sleeping");
    }
    updatePreference(key, value) {
        this.preferences[key] = value; this.savePreferences(); this.panel.syncPreferences(this.preferences); this.updateEnabled();
        if (key === "enabled" && value) { this.setState("happy"); this.bubble.show("I’m back whenever you’re ready.", {state:"happy"}); }
        if (key === "locked" && value) this.savePosition();
        if (key === "roaming" && value) this.roam();
        this.updateRoamingTimer();
    }
    updateEnabled() {
        this.root.classList.toggle("is-disabled", !this.preferences.enabled);
        if (this.preferences.enabled && window.apiService?.isApiMode && window.apiService.token()) this.events.start();
        if (!this.preferences.enabled) { this.events.stop(); this.bubble.hide(); this.root.classList.add("is-minimized"); this.setState("sleeping"); }
        this.updateRoamingTimer();
    }
    updateRoamingTimer() {
        const shouldRun = this.preferences.enabled && this.preferences.roaming && !this.preferences.locked && !document.hidden && !this.isReducedMotion() && innerWidth > 700 && !["alert", "thinking"].includes(this.root.dataset.state);
        if (shouldRun && !this.roamTimer) this.roamTimer = setInterval(() => this.roam(), 27000);
        if (!shouldRun && this.roamTimer) { clearInterval(this.roamTimer); this.roamTimer = null; }
    }
    startDrag(event) {
        if (event.button !== 0 || this.preferences.locked || this.isReducedMotion()) return;
        this.dragStart = {x:event.clientX, y:event.clientY, origin:{...this.position}, pointerId:event.pointerId};
    }
    moveDrag(event) {
        if (!this.dragStart || this.dragStart.pointerId !== event.pointerId) return;
        const dx = event.clientX - this.dragStart.x, dy = event.clientY - this.dragStart.y;
        if (Math.abs(dx) + Math.abs(dy) > 5) { this.dragged = true; this.root.classList.add("is-dragging"); }
        if (!this.dragged) return;
        this.position = {x:this.dragStart.origin.x + dx, y:this.dragStart.origin.y + dy}; this.applyPosition(); this.panel.place();
    }
    endDrag() {
        if (!this.dragStart) return;
        this.dragStart = null; this.root.classList.remove("is-dragging");
        if (this.dragged) { this.position.x = Math.max(8, Math.min(this.position.x, innerWidth - 124)); this.position.y = Math.max(76, Math.min(this.position.y, innerHeight - 150)); this.savePosition(); setTimeout(() => { this.dragged = false; }, 80); }
    }
    isReducedMotion() { return matchMedia("(prefers-reduced-motion: reduce)").matches; }
    roam() {
        if (!this.preferences.enabled || !this.preferences.roaming || this.preferences.locked || this.root.classList.contains("astro-panel-open") || document.hidden || this.isReducedMotion() || innerWidth <= 700 || ["alert", "thinking"].includes(this.root.dataset.state)) return;
        const size = this.dimensions(), x = Math.max(8, innerWidth - size.width - 12);
        const controls = [...document.querySelectorAll("button, a[href], input, select, textarea, canvas, [role='button']")]
            .filter(node => !node.closest("#astro-companion") && node.getClientRects().length).map(node => node.getBoundingClientRect());
        const spots = [];
        for (let y = 90; y <= innerHeight - size.height - 20; y += 76) {
            const rect={left:x,top:y,right:x+size.width,bottom:y+size.height};
            const collision=controls.some(c => Math.max(0,Math.min(rect.right,c.right)-Math.max(rect.left,c.left))*Math.max(0,Math.min(rect.bottom,c.bottom)-Math.max(rect.top,c.top))>80);
            if (!collision && Math.abs(y-this.position.y)>130) spots.push({x,y});
        }
        const next = spots.sort((a,b) => Math.abs(a.y-this.position.y)-Math.abs(b.y-this.position.y))[0];
        if (!next) return;
        this.position = next; this.applyPosition();
        if (Math.random() < .4) this.setState("idle");
    }
    handleNotification(record) {
        if (!record || !this.preferences.enabled) return;
        this.panel.renderNotifications(this.events.notifications);
        const critical = record.level === "critical";
        const successfulAction = ["check-in-saved", "exercise-saved", "measurement-saved"].includes(record.type);
        if (critical) { this.activeCritical = record; this.setState("alert"); this.root.classList.add("astro-alert-active"); }
        else if (this.activeCritical) return;
        else if (record.level === "important") this.setState("concerned");
        else if (successfulAction) this.setState("happy");
        if (critical || !this.root.classList.contains("astro-panel-open")) this.bubble.show(record.text, {state:critical ? "alert" : record.level === "important" ? "concerned" : successfulAction ? "happy" : "talking", persistent:critical || record.level === "important", priority:record.level});
    }
    destroy() { this.events.stop(); clearInterval(this.roamTimer); this.panel.node.remove(); this.root.remove(); }
}
window.AstroCompanion = AstroCompanion;
if (!window.astroCompanion) new AstroCompanion();
