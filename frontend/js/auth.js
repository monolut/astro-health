class AuthService {
    constructor() {
        this.storageKeyUser = "astra_current_user";
        this.sessionKey = "astra_current_session";
        this.demoSessionKey = "astra_demo_session";
        this.demoUsersKey = "astra_demo_users";
        this.redirectingForExpiry = false;
        this.initDemoUsers();
        window.addEventListener("astra:modechange", () => this.checkAuthGuard());
        this.checkAuthGuard();
    }

    isPublicPage() {
        return new Set(["login.html", "signup.html", "forgot-password.html"])
            .has(window.location.pathname.split("/").pop() || "index.html");
    }

    checkAuthGuard() {
        const user = this.getCurrentUser();
        const page = window.location.pathname.split("/").pop() || "index.html";
        if (!user && !this.isPublicPage()) { this.redirectToLogin(); return; }
        if (!user) return;

        const doctor = ["DOCTOR", "MEDICAL_OFFICER", "ADMINISTRATOR"].includes(user.role);
        const commander = user.role === "MISSION_COMMANDER";
        const doctorPages = new Set(["medical-center.html", "medical-profiles.html", "medical-activity.html"]);
        const operatorPages = new Set(["crew-monitoring.html"]);
        const doctorShellPages = new Set(["medical-center.html", "medical-profiles.html", "medical-activity.html", "alerts.html", "messages.html", "settings.html", "nasa.html"]);
        if (doctorPages.has(page) && !doctor) { window.location.replace("index.html"); return; }
        if (operatorPages.has(page) && !doctor && !commander) { window.location.replace("index.html"); return; }
        if (doctor && !doctorShellPages.has(page) && !operatorPages.has(page) && !this.isPublicPage()) { window.location.replace("medical-center.html"); return; }
        if (commander && page !== "crew-monitoring.html" && !this.isPublicPage()) { window.location.replace("crew-monitoring.html"); return; }
        if (["login.html", "signup.html"].includes(page)) window.location.replace(doctor ? "medical-center.html" : commander ? "crew-monitoring.html" : "index.html");
    }

    isDoctor(user = this.getCurrentUser()) {
        return ["DOCTOR", "MEDICAL_OFFICER", "ADMINISTRATOR"].includes(user?.role);
    }

    isMissionCommander(user = this.getCurrentUser()) { return user?.role === "MISSION_COMMANDER"; }

    landingPage(user = this.getCurrentUser()) {
        return this.isDoctor(user) ? "medical-center.html" : this.isMissionCommander(user) ? "crew-monitoring.html" : "index.html";
    }

    initDemoUsers() {
        const demoUsers = [
            {id: "usr-01", fullName: "Mihail Ertea", email: "mihailertea@gmail.com", role: "ASTRONAUT", crewId: "ART-AX4-01", avatar: "👨‍🚀", seed: true},
            {id: "usr-02", fullName: "Dr. Elena Vancea", email: "elena.vancea@astra.med", role: "MEDICAL_OFFICER", crewId: "MED-MO-02", avatar: "👩‍⚕️", seed: true},
            {id: "usr-03", fullName: "Cmdr. John Miller", email: "john.miller@astra.cmd", role: "MISSION_COMMANDER", crewId: "CMD-CC-03", avatar: "🎖️", seed: true}
        ];
        try {
            const existing = JSON.parse(localStorage.getItem(this.demoUsersKey) || "[]");
            const users = Array.isArray(existing) ? existing : [];
            for (const user of demoUsers) {
                if (!users.some(candidate => candidate.email?.toLowerCase() === user.email)) users.push(user);
            }
            localStorage.setItem(this.demoUsersKey, JSON.stringify(users));
        } catch (_) {
        }
    }

    getSession() {
        try {
            const stored = localStorage.getItem(this.sessionKey);
            if (!stored) return null;
            const session = JSON.parse(stored);
            if (!session?.accessToken) {
                this.clearSession();
                return null;
            }
            const expiration = Number(session.expiresAt) || this.jwtExpiration(session.accessToken);
            if (expiration && Date.now() >= expiration) {
                this.handleSessionExpired();
                return null;
            }
            return {...session, expiresAt: expiration || null};
        } catch (_) {
            this.clearSession();
            return null;
        }
    }

    jwtExpiration(token) {
        try {
            const encoded = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
            const payload = JSON.parse(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, "=")));
            return Number(payload.exp) * 1000 || null;
        } catch (_) { return null; }
    }

    async hashPassword(password, saltBytes = globalThis.crypto?.getRandomValues(new Uint8Array(16))) {
        if (!globalThis.crypto?.subtle || !saltBytes) throw new Error("Autentificarea demo necesită localhost sau HTTPS.");
        const key = await globalThis.crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
        const bits = await globalThis.crypto.subtle.deriveBits({name: "PBKDF2", salt: saltBytes, iterations: 210000, hash: "SHA-256"}, key, 256);
        const toBase64 = bytes => btoa(String.fromCharCode(...bytes));
        return `pbkdf2$${toBase64(saltBytes)}$${toBase64(new Uint8Array(bits))}`;
    }

    async verifyPassword(password, stored, user) {
        if (user.seed) return password === "ASTRA-Demo-2026!";
        if (typeof stored !== "string" || !stored.startsWith("pbkdf2$")) return false;
        try {
            const [, saltText, expected] = stored.split("$");
            const salt = Uint8Array.from(atob(saltText), char => char.charCodeAt(0));
            const actual = await this.hashPassword(password, salt);
            return actual.split("$")[2] === expected;
        } catch (_) { return false; }
    }

    saveApiSession(response) {
        if (!response?.accessToken) throw new Error("Backendul nu a returnat un token de acces.");
        const expiresIn = Number(response.expiresIn);
        const session = {
            ...response,
            expiresAt: Number.isFinite(expiresIn) && expiresIn > 0 ? Date.now() + expiresIn : this.jwtExpiration(response.accessToken),
            source: "backend"
        };
        localStorage.setItem(this.sessionKey, JSON.stringify(session));
        const user = this.userFromApiSession(session);
        localStorage.setItem(this.storageKeyUser, JSON.stringify(user));
        localStorage.removeItem(this.demoSessionKey);
        window.dispatchEvent(new CustomEvent("astraUserChanged", {detail: user}));
        return user;
    }

    userFromApiSession(session) {
        const doctor = session.role === "DOCTOR";
        return {
            id: session.userId,
            userId: session.userId,
            astronautId: session.astronautId == null ? null : String(session.astronautId),
            crewId: session.crewId,
            name: session.fullName || session.email,
            fullName: session.fullName || session.email,
            email: session.email,
            role: session.role,
            avatar: doctor ? "👩‍⚕️" : "🧑‍🚀",
            source: "backend"
        };
    }

    async login(email, password) {
        const normalizedEmail = String(email || "").trim().toLowerCase();
        if (window.apiService?.isApiMode) {
            const response = await window.apiService.login(normalizedEmail, String(password || ""));
            return this.saveApiSession(response);
        }
        const users = this.readDemoUsers();
        const user = users.find(candidate => String(candidate.email).toLowerCase() === normalizedEmail);
        if (!user || !(await this.verifyPassword(String(password || ""), user.passwordHash, user))) {
            throw new Error("Emailul sau parola demo nu sunt corecte.");
        }
        return this.startDemoSession(user);
    }

    async signup(data) {
        const requestedRole = data.role === "DOCTOR" ? "DOCTOR" : "ASTRONAUT";
        const normalized = {
            fullName: String(data.fullName || "").trim(),
            email: String(data.email || "").trim().toLowerCase(),
            password: String(data.password || ""),
            crewId: String(data.crewId || "").trim(),
            nationality: String(data.nationality || "").trim() || null,
            missionName: String(data.missionName || "").trim() || null
        };
        if (window.apiService?.isApiMode) {
            const response = requestedRole === "DOCTOR"
                ? await window.apiService.registerDoctor({email: normalized.email, password: normalized.password, crewId: normalized.crewId})
                : await window.apiService.registerAstronaut(normalized);
            return this.saveApiSession(response);
        }
        if (requestedRole === "DOCTOR") throw new Error("Înregistrarea medicilor este disponibilă doar prin backend.");
        const users = this.readDemoUsers();
        if (users.some(user => String(user.email).toLowerCase() === normalized.email)) throw new Error("Există deja un cont demo cu această adresă de email.");
        const passwordHash = await this.hashPassword(normalized.password);
        const user = {id: `demo-${Date.now()}`, ...normalized, role: "ASTRONAUT", avatar: "🧑‍🚀", passwordHash};
        users.push(user);
        localStorage.setItem(this.demoUsersKey, JSON.stringify(users));
        return this.startDemoSession(user);
    }

    readDemoUsers() {
        try {
            const users = JSON.parse(localStorage.getItem(this.demoUsersKey) || "[]");
            return Array.isArray(users) ? users : [];
        } catch (_) { return []; }
    }

    startDemoSession(user) {
        const publicUser = {...user};
        delete publicUser.passwordHash;
        delete publicUser.seed;
        localStorage.setItem(this.demoSessionKey, JSON.stringify({userId: user.id, startedAt: Date.now()}));
        localStorage.setItem(this.storageKeyUser, JSON.stringify(publicUser));
        localStorage.removeItem(this.sessionKey);
        window.dispatchEvent(new CustomEvent("astraUserChanged", {detail: publicUser}));
        return publicUser;
    }

    getCurrentUser() {
        if (window.apiService?.isApiMode) {
            const session = this.getSession();
            return session ? this.userFromApiSession(session) : null;
        }
        try {
            const demoSession = JSON.parse(localStorage.getItem(this.demoSessionKey) || "null");
            if (!demoSession) return null;
            const user = this.readDemoUsers().find(candidate => candidate.id === demoSession.userId);
            if (!user) return null;
            const publicUser = {...user};
            delete publicUser.passwordHash;
            delete publicUser.seed;
            return publicUser;
        } catch (_) { return null; }
    }

    switchUser(userId) {
        if (window.apiService?.isApiMode) return false;
        const user = this.readDemoUsers().find(candidate => candidate.id === userId || candidate.email === userId);
        if (!user) return false;
        localStorage.setItem(this.demoSessionKey, JSON.stringify({userId: user.id, startedAt: Date.now()}));
        const publicUser = {...user};
        delete publicUser.passwordHash;
        delete publicUser.seed;
        localStorage.setItem(this.storageKeyUser, JSON.stringify(publicUser));
        window.dispatchEvent(new CustomEvent("astraUserChanged", {detail: publicUser}));
        return true;
    }

    clearSession() {
        localStorage.removeItem(this.sessionKey);
        localStorage.removeItem(this.demoSessionKey);
        localStorage.removeItem(this.storageKeyUser);
    }

    handleSessionExpired() {
        this.clearSession();
        this.redirectToLogin();
    }

    redirectToLogin() {
        if (this.redirectingForExpiry || this.isPublicPage()) return;
        this.redirectingForExpiry = true;
        window.location.replace("login.html");
    }

    logout() {
        this.clearSession();
        window.location.href = "login.html";
    }
}

if (!window.authService) window.authService = new AuthService();
