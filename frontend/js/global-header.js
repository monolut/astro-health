/**
 * ASTRA Health - Global Header with Dedicated Switch Account Modal & Account Management
 */
class GlobalHeader {
    constructor() {
        this.ensureDemoUsers();
        this.ensureSleepNavigation();
        this.ensureNasaNavigation();
        this.ensureEnvironmentNavigation();
        this.mount();
        this.bindEvents();
        this.syncSidebarState();
    }

    ensureSleepNavigation() {
        document.querySelectorAll("aside .nav-links").forEach(list => {
            if (list.querySelector('a[href="sleep.html"]')) return;
            const link = document.createElement("a");
            link.href = "sleep.html";
            link.textContent = "🌙 Sleep & Recovery";
            const item = document.createElement("li");
            item.append(link);
            const assessment = [...list.querySelectorAll("a")].find(anchor => anchor.href.endsWith("assessment.html"));
            if (assessment?.parentElement) assessment.parentElement.after(item);
            else list.append(item);
        });
    }

    ensureNasaNavigation() {
        document.querySelectorAll("aside .nav-links").forEach(list => {
            if (list.querySelector('a[href="nasa.html"]')) return;
            const link = document.createElement("a");
            link.href = "nasa.html";
            link.textContent = "🛰️ NASA Data Center";
            const item = document.createElement("li");
            item.append(link);
            const telemetry = [...list.querySelectorAll("a")].find(anchor => anchor.href.endsWith("telemetry.html"));
            if (telemetry?.parentElement) telemetry.parentElement.after(item);
            else list.append(item);
        });
    }

    ensureEnvironmentNavigation() {
        document.querySelectorAll("aside .nav-links").forEach(list => {
            if (list.querySelector('a[href="environment-monitoring.html"]')) return;
            const link = document.createElement("a"); link.href = "environment-monitoring.html"; link.textContent = "🌍 Environment Monitoring";
            const item = document.createElement("li"); item.append(link);
            const nasa = [...list.querySelectorAll("a")].find(anchor => anchor.href.endsWith("nasa.html"));
            if (nasa?.parentElement) nasa.parentElement.after(item); else list.append(item);
        });
    }

    ensureDemoUsers() {
        let users = [];
        try {
            users = JSON.parse(localStorage.getItem('astra_demo_users') || '[]');
        } catch (e) {
        }

        if (users.length === 0) {
            const astronauts = (typeof DEMO_DATA !== 'undefined' && DEMO_DATA.astronauts) ? DEMO_DATA.astronauts : [
                {id: 'ast-01', name: 'Stive', role: 'Astronaut', email: 'stive@astra.space', avatar: '👨‍🚀'},
                {
                    id: 'ast-02',
                    name: 'Dr. Elena Vancea',
                    role: 'MEDICAL_OFFICER',
                    email: 'elena@astra.space',
                    avatar: '👩‍⚕️'
                },
                {
                    id: 'ast-03',
                    name: 'Commander Alex',
                    role: 'MISSION_COMMANDER',
                    email: 'alex@astra.space',
                    avatar: '👨‍✈️'
                }
            ];

            users = astronauts.map((ast, idx) => ({
                id: ast.id || `ast-0${idx + 1}`,
                email: ast.email || `${ast.name.toLowerCase().replace(/\s+/g, '')}@astra.space`,
                fullName: ast.name || ast.fullName,
                role: ast.role || (idx === 0 ? 'MEDICAL_OFFICER' : (idx === 1 ? 'MEDICAL_OFFICER' : 'Astronaut')),
                avatar: ast.avatar || '👨‍🚀'
            }));
            localStorage.setItem('astra_demo_users', JSON.stringify(users));
        }

        if (!window.apiService?.isApiMode && !localStorage.getItem('astra_current_user') && users.length > 0) {
            localStorage.setItem('astra_current_user', JSON.stringify(users[0]));
        }
    }

    render() {
        const currentUser = window.authService ? window.authService.getCurrentUser() : JSON.parse(localStorage.getItem('astra_current_user') || 'null');
        const isDoctor = this.isMedicalUser(currentUser);
        const currentPage = window.location.pathname.split('/').pop() || 'index.html';
        const activeLink = [...document.querySelectorAll('aside .nav-links a')].find(anchor => anchor.getAttribute('href') === currentPage);
        const pageTitle = activeLink?.textContent?.trim() || document.title.split(/[—·|]/)[0].trim() || 'Mission workspace';

        return `
            <header class="astra-global-header ${isDoctor ? 'is-medical-header' : 'is-astronaut-header'}">
                <div class="header-leading">
                    <button class="sidebar-toggle" id="sidebarToggle" type="button" aria-label="Open navigation menu" aria-controls="app-sidebar" aria-expanded="false"><span aria-hidden="true">☰</span></button>
                    <div class="header-page-context"><span class="header-kicker">${isDoctor ? 'ARTEMIS-IV · CLINICAL CONSOLE' : 'ARTEMIS-IV · MISSION HEALTH'}</span><strong>${pageTitle}</strong></div>
                </div>
                <div class="header-controls">
                    ${isDoctor ? '' : '<a class="header-astro-link" href="ai.html"><span aria-hidden="true">✦</span> ASTRO AI</a>'}
                    <div class="header-auth-section" id="headerAuthContainer">
                        ${currentUser ? this.renderUserPill(currentUser) : this.renderAuthButtons()}
                    </div>
                </div>
            </header>
        `;
    }

    renderUserPill(currentUser) {
        let roleDisplay = currentUser.role || 'Astronaut';
        if (this.isMedicalUser(currentUser)) roleDisplay = 'MEDIC';
        else if (roleDisplay === 'MISSION_COMMANDER') roleDisplay = 'Commander';
        else if (roleDisplay === 'ADMINISTRATOR') roleDisplay = 'Administrator';
        const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, character => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[character]));
        const displayName = escapeHTML(currentUser.fullName || currentUser.email || 'AstroHealth user');
        const displayEmail = escapeHTML(currentUser.email || roleDisplay);
        const safeRole = escapeHTML(roleDisplay);
        const avatar = escapeHTML(currentUser.avatar || (this.isMedicalUser(currentUser) ? '⚕' : '◉'));
        const demoControls = window.apiService?.isApiMode ? '' : `
                <button class="dropdown-item" id="openSwitchModalBtn" type="button"><span aria-hidden="true">⇄</span> Switch account</button>
                <div class="dropdown-divider" role="separator"></div>`;

        return `
            <div class="profile-control">
                <button class="user-profile-pill" id="profilePillToggle" type="button" aria-haspopup="true" aria-expanded="false" aria-controls="profileDropdownMenu" aria-label="Profile and account settings for ${displayName}">
                    <span class="user-avatar-icon" aria-hidden="true">${avatar}</span>
                    <span class="user-meta">
                        <span class="u-name">${displayName}</span>
                        <span class="u-role">${safeRole}</span>
                    </span>
                    <span class="dropdown-arrow" aria-hidden="true">⌄</span>
                </button>
                <div class="profile-dropdown-menu" id="profileDropdownMenu" role="group" aria-label="Account settings">
                    <div class="profile-menu-heading"><strong>${displayName}</strong><span>${displayEmail}</span><small>${safeRole}</small></div>
                    ${demoControls}
                    <a class="dropdown-item" href="settings.html"><span aria-hidden="true">⚙</span> Settings</a>
                    <button class="dropdown-item logout-item" id="headerLogoutBtn" type="button"><span aria-hidden="true">↪</span> Log out</button>
                </div>
            </div>
        `;
    }

    renderAuthButtons() {
        return `
            <a href="login.html" class="btn-auth-login">Log in</a>
            <a href="signup.html" class="btn-auth-signup">Sign up</a>
        `;
    }

    renderSwitchModal() {
        if (window.apiService?.isApiMode) return "";
        let users = [];
        try {
            users = JSON.parse(localStorage.getItem('astra_demo_users') || '[]');
        } catch (e) {
        }

        const currentUser = window.authService ? window.authService.getCurrentUser() : JSON.parse(localStorage.getItem('astra_current_user') || 'null');

        let userCardsHTML = users.map(u => {
            const isCurrent = currentUser && (currentUser.email === u.email || currentUser.id === u.id);
            return `
                <div class="switch-account-card ${isCurrent ? 'current-active-card' : ''}" style="display: flex; align-items: center; justify-content: space-between; background: var(--bg-primary); border: 1px solid ${isCurrent ? 'var(--accent-cyan)' : 'var(--border-color)'}; padding: 10px 14px; border-radius: 8px; margin-bottom: 8px;">
                    <div style="display: flex; align-items: center; gap: 12px; cursor: pointer; flex-grow: 1;" class="select-account-trigger" data-email="${u.email || u.id}">
                        <div style="font-size: 1.5rem; background: rgba(0,240,255,0.1); padding: 6px; border-radius: 50%;">${u.avatar || '👨‍🚀'}</div>
                        <div>
                            <div style="font-weight: 600; color: var(--text-main);">${u.fullName || u.name}</div>
                            <div style="font-size: 0.75rem; color: var(--text-muted); font-family: monospace;">${u.email} (${u.role || 'Astronaut'})</div>
                        </div>
                    </div>
                    ${!isCurrent ? `<button class="btn-delete-account" data-email="${u.email || u.id}" title="Șterge contul" style="background: none; border: none; cursor: pointer; font-size: 1rem;">🗑️</button>` : `<span style="font-size: 0.7rem; color: var(--accent-cyan); font-family: monospace; background: rgba(0,240,255,0.1); padding: 4px 8px; border-radius: 4px;">ACTIV</span>`}
                </div>
            `;
        }).join('');

        return `
            <div id="switchAccountModal" class="astra-modal-overlay" style="display: none; position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgba(0,0,0,0.7); z-index: 9999; align-items: center; justify-content: center;">
                <div class="astra-modal-content" style="background: var(--bg-card, #111a2e); border: 1px solid var(--border-color, #233554); border-radius: 12px; padding: 24px; width: 420px; max-width: 90%; box-shadow: 0 20px 40px rgba(0,0,0,0.6);">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
                        <h3 style="margin: 0; color: var(--text-main); font-size: 1.1rem;">🔄 Comută sau Gestionează Conturile</h3>
                        <button id="closeSwitchModalBtn" style="background: none; border: none; color: var(--text-muted); font-size: 1.2rem; cursor: pointer;">✕</button>
                    </div>
                    
                    <div style="max-height: 250px; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; margin-bottom: 20px;">
                        ${userCardsHTML}
                    </div>

                    <div style="border-top: 1px solid var(--border-color); padding-top: 15px;">
                        <div style="font-size: 0.8rem; font-weight: 600; margin-bottom: 8px; color: var(--text-main);">Conectează alt cont / Adaugă cont nou:</div>
                        <div style="display: flex; gap: 8px;">
                            <input type="email" id="quickAddEmail" placeholder="email@astra.space" style="flex-grow: 1; background: var(--bg-primary); border: 1px solid var(--border-color); padding: 8px 12px; border-radius: 6px; color: var(--text-main); font-size: 0.85rem;">
                            <button id="quickAddAccountBtn" style="background: var(--accent-cyan); color: var(--bg-primary); border: none; padding: 8px 16px; border-radius: 6px; font-weight: 600; cursor: pointer; font-size: 0.85rem;">Conectare</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    mount() {
        this.renderRoleNavigation();
        document.querySelectorAll('header:not(.astra-global-header), .mission-info, .astronaut-selector').forEach(el => {
            if (!el.closest('aside')) {
                el.remove();
            }
        });

        let existingHeader = document.querySelector('.astra-global-header');
        let existingModal = document.getElementById('switchAccountModal');
        if (existingModal) existingModal.remove();

        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = this.render() + this.renderSwitchModal();

        const newHeader = tempDiv.querySelector('.astra-global-header');
        const newModal = tempDiv.querySelector('#switchAccountModal');

        if (existingHeader) {
            existingHeader.replaceWith(newHeader);
        } else {
            const mainEl = document.querySelector('main') || document.body;
            if (document.body.classList.contains('medical-console') && mainEl.parentElement === document.body) {
                document.body.insertBefore(newHeader, mainEl);
            } else {
                mainEl.insertBefore(newHeader, mainEl.firstChild);
            }
        }

        if (newModal) {
            document.body.appendChild(newModal);
        }

        this.mountAstronautCompanion();

    }

    mountAstronautCompanion() {
        if (window.location.pathname.split("/").pop() === "ai.html") {
            window.astroCompanion?.destroy?.();
            window.astroCompanion = null;
            document.getElementById("astro-companion")?.remove();
            document.getElementById("astro-companion-styles")?.remove();
            return;
        }
        const user = window.authService?.getCurrentUser();
        if (user?.role !== "ASTRONAUT") {
            window.astroCompanion?.destroy?.();
            window.astroCompanion = null;
            document.getElementById("astro-companion")?.remove();
            document.getElementById("astro-companion-styles")?.remove();
            return;
        }
        if (document.getElementById("astro-companion") || window.astroCompanionLoading) return;
        window.astroCompanionLoading = true;
        const stylesheet = document.createElement("link");
        stylesheet.id = "astro-companion-styles";
        stylesheet.rel = "stylesheet";
        stylesheet.href = "css/astro-companion.css";
        document.head.appendChild(stylesheet);

        const load = (file) => new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = `js/${file}`;
            script.onload = resolve;
            script.onerror = () => reject(new Error(`Could not load ${file}`));
            document.body.appendChild(script);
        });
        ["astro-character.js", "astro-speech-bubble.js", "astro-events.js", "astro-assistant-panel.js", "astro-companion.js"]
            .reduce((chain, file) => chain.then(() => load(file)), Promise.resolve())
            .catch(() => { window.astroCompanionLoading = false; });
    }

    isMedicalUser(user) { return ["DOCTOR", "MEDICAL_OFFICER", "ADMINISTRATOR"].includes(user?.role); }

    renderRoleNavigation() {
        const user = window.authService?.getCurrentUser();
        const doctor = this.isMedicalUser(user);
        document.body.dataset.appShell = "true";
        document.body.dataset.role = doctor ? "medical" : "astronaut";
        const astronautLinks = [
            ["index.html", "📊 Dashboard"], ["twin.html", "🧬 Digital Twin"], ["telemetry.html", "📈 Telemetry"],
            ["ai.html", "✦ ASTRO AI"], ["insights.html", "🛡️ Insights & Risks"], ["assessment.html", "📝 Self-Assessment"],
            ["nasa.html", "🛰️ NASA Data Center"], ["environment-monitoring.html", "🌍 Environment Monitoring"],
            ["exercise.html", "💪 Exercise"], ["procedures.html", "🩺 Guided Procedures"],
            ["records.html", "📋 Medical Records"], ["offline.html", "🛰️ Mission Autonomy"], ["emergency.html", "🚨 Emergency Center"],
            ["alerts.html", "🔔 Smart Alerts"], ["messages.html", "💬 Crew Communications"]
        ];
        const doctorLinks = [
            ["medical-center.html", "⌂ Medical Operations"], ["crew-monitoring.html", "◉ Crew Monitoring"],
            ["medical-profiles.html", "▤ Medical Profiles"], ["alerts.html", "⚑ Medical Alerts"],
            ["messages.html", "✉ Crew Communications"], ["medical-activity.html", "◷ Medical Activity Log"]
        ];
        const links = doctor ? doctorLinks : astronautLinks;
        const page = window.location.pathname.split("/").pop() || (doctor ? "medical-center.html" : "index.html");
        document.querySelectorAll("body > aside").forEach((sidebar, index) => {
            sidebar.id ||= index === 0 ? "app-sidebar" : `app-sidebar-${index + 1}`;
            sidebar.setAttribute("aria-label", doctor ? "Medical navigation" : "Astronaut navigation");
            sidebar.querySelectorAll(".logo-area").forEach(logo => logo.remove());
            const list = sidebar.querySelector(".nav-links");
            if (list && list.parentElement?.tagName !== "NAV") {
                const nav = document.createElement("nav");
                nav.className = "app-sidebar-nav";
                nav.setAttribute("aria-label", doctor ? "Medical navigation" : "Astronaut navigation");
                list.before(nav);
                nav.append(list);
            }
            if (!sidebar.querySelector(".sidebar-brand")) {
                const brand = document.createElement("a");
                brand.className = "sidebar-brand";
                brand.href = doctor ? "medical-center.html" : "index.html";
                brand.innerHTML = '<span class="sidebar-brand-mark" aria-hidden="true">⚡</span><span><strong>ASTRA Health</strong><small>MISSION HEALTH SYSTEM</small></span>';
                sidebar.prepend(brand);
            }
        });
        document.querySelectorAll("aside .nav-links").forEach(list => {
            list.setAttribute("aria-label", doctor ? "Medical navigation" : "Astronaut navigation");
            list.innerHTML = links.map(([href, label]) => `<li${page === href ? ' class="active"' : ''}><a href="${href}"${page === href ? ' aria-current="page"' : ''}>${label}</a></li>`).join("");
        });
        if (doctor) {
            document.querySelectorAll("body.medical-console > aside").forEach(sidebar => {
                if (sidebar.querySelector("#apiModeToggle")) return;
                const box = document.createElement("div");
                box.className = "mode-toggle-box doctor-api-mode";
                box.innerHTML = '<label><span>API Mode · Live data</span><input type="checkbox" id="apiModeToggle" aria-label="Activează modul API"></label>';
                sidebar.appendChild(box);
                const toggle = box.querySelector("#apiModeToggle");
                toggle.checked = Boolean(window.apiService?.isApiMode);
                toggle.addEventListener("change", () => window.apiService?.setMode(toggle.checked));
            });
        }
    }

    bindEvents() {
        if (window._headerEventsBound) return;
        window._headerEventsBound = true;

        window.addEventListener("astra:modechange", () => {
            if (document.body.classList.contains("medical-console")) window.location.reload();
        });

        document.addEventListener("click", event => {
            const toggle = event.target.closest("#sidebarToggle");
            const sidebar = document.getElementById("app-sidebar");
            if (toggle && sidebar) {
                const open = document.body.classList.toggle("sidebar-open");
                toggle.setAttribute("aria-expanded", String(open));
                toggle.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
                sidebar.inert = !open && window.matchMedia("(max-width: 980px)").matches;
                return;
            }
            if (document.body.classList.contains("sidebar-open") && (event.target.closest("#app-sidebar a") || !event.target.closest("#app-sidebar"))) {
                document.body.classList.remove("sidebar-open");
                document.getElementById("sidebarToggle")?.setAttribute("aria-expanded", "false");
                if (sidebar && window.matchMedia("(max-width: 980px)").matches) sidebar.inert = true;
            }
        });
        document.addEventListener("keydown", event => {
            if (event.key !== "Escape" || !document.body.classList.contains("sidebar-open")) return;
            document.body.classList.remove("sidebar-open");
            const toggle = document.getElementById("sidebarToggle");
            toggle?.setAttribute("aria-expanded", "false");
            toggle?.focus();
            const sidebar = document.getElementById("app-sidebar");
            if (sidebar && window.matchMedia("(max-width: 980px)").matches) sidebar.inert = true;
        });
        window.addEventListener("resize", () => this.syncSidebarState());

        document.addEventListener('click', (e) => {
            const pill = document.getElementById('profilePillToggle');
            const menu = document.getElementById('profileDropdownMenu');
            if (!menu) return;

            if (pill && (pill === e.target || pill.contains(e.target))) {
                const open = !menu.classList.contains('show');
                menu.classList.toggle('show', open);
                pill.setAttribute('aria-expanded', String(open));
            } else if (!menu.contains(e.target)) {
                menu.classList.remove('show');
                pill?.setAttribute('aria-expanded', 'false');
            }
        });
        document.addEventListener('keydown', event => {
            if (event.key !== 'Escape') return;
            const menu = document.getElementById('profileDropdownMenu');
            if (!menu?.classList.contains('show')) return;
            menu.classList.remove('show');
            const pill = document.getElementById('profilePillToggle');
            pill?.setAttribute('aria-expanded', 'false');
            pill?.focus();
        });

        // Deschidere / Închidere Modal Switch folosind .closest() pentru a prinde și click-urile pe text/iconițe
        document.addEventListener('click', (e) => {
            const modal = document.getElementById('switchAccountModal');
            if (!modal) return;

            const openBtn = e.target.closest('#openSwitchModalBtn');
            const closeBtn = e.target.closest('#closeSwitchModalBtn');

            if (openBtn) {
                document.getElementById('profileDropdownMenu')?.classList.remove('show');
                modal.style.display = 'flex';
            }
            if (closeBtn || e.target === modal) {
                modal.style.display = 'none';
            }
        });

        // Selectare cont existent din modal
        document.addEventListener('click', (e) => {
            const trigger = e.target.closest('.select-account-trigger');
            if (trigger && !window.apiService?.isApiMode) {
                const targetEmail = trigger.getAttribute('data-email');
                let users = [];
                try {
                    users = JSON.parse(localStorage.getItem('astra_demo_users') || '[]');
                } catch (err) {
                }

                const selectedUser = users.find(u => u.email === targetEmail || u.id === targetEmail);
                if (selectedUser) {
                    if (window.authService?.switchUser) window.authService.switchUser(selectedUser.id);
                    else localStorage.setItem('astra_current_user', JSON.stringify(selectedUser));
                    window.dispatchEvent(new Event('storage'));
                    window.location.reload();
                }
            }
        });

        // Ștergere cont din listă
        document.addEventListener('click', (e) => {
            const deleteBtn = e.target.closest('.btn-delete-account');
            if (deleteBtn && !window.apiService?.isApiMode) {
                const targetEmail = deleteBtn.getAttribute('data-email');
                let users = [];
                try {
                    users = JSON.parse(localStorage.getItem('astra_demo_users') || '[]');
                } catch (err) {
                }

                users = users.filter(u => u.email !== targetEmail && u.id !== targetEmail);
                localStorage.setItem('astra_demo_users', JSON.stringify(users));
                this.mount();
            }
        });

        // Adăugare cont nou / Conectare rapidă
        document.addEventListener('click', (e) => {
            const addBtn = e.target.closest('#quickAddAccountBtn');
            if (addBtn && !window.apiService?.isApiMode) {
                const emailInput = document.getElementById('quickAddEmail');
                const email = emailInput ? emailInput.value.trim() : '';
                if (!email) return;

                let users = [];
                try {
                    users = JSON.parse(localStorage.getItem('astra_demo_users') || '[]');
                } catch (err) {
                }

                let existing = users.find(u => u.email === email);
                if (!existing) {
                    existing = {
                        id: email.split('@')[0],
                        email: email,
                        fullName: email.split('@')[0].toUpperCase(),
                        role: 'Astronaut',
                        avatar: '👨‍🚀'
                    };
                    users.push(existing);
                    localStorage.setItem('astra_demo_users', JSON.stringify(users));
                }

                if (window.authService?.switchUser) window.authService.switchUser(existing.id);
                else localStorage.setItem('astra_current_user', JSON.stringify(existing));
                window.dispatchEvent(new Event('storage'));
                window.location.reload();
            }
        });

        // Logout
        document.addEventListener('click', (e) => {
            const logoutBtn = e.target.closest('#headerLogoutBtn');
            if (logoutBtn) {
                e.preventDefault();
                if (window.authService && typeof window.authService.logout === 'function') {
                    window.authService.logout();
                } else {
                    localStorage.removeItem('astra_current_user');
                }
                window.location.href = 'login.html';
            }
        });

        window.addEventListener('storage', () => {
            this.mount();
        });
    }

    syncSidebarState() {
        const sidebar = document.getElementById("app-sidebar");
        if (!sidebar) return;
        const mobile = window.matchMedia("(max-width: 980px)").matches;
        if (!mobile) {
            document.body.classList.remove("sidebar-open");
            document.getElementById("sidebarToggle")?.setAttribute("aria-expanded", "false");
        }
        sidebar.inert = mobile && !document.body.classList.contains("sidebar-open");
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (!window.globalHeaderInstance) {
        window.globalHeaderInstance = new GlobalHeader();
    }
});
