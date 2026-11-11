/**
 * ASTRA Health - Global Header with Dedicated Switch Account Modal & Account Management
 */
class GlobalHeader {
    constructor() {
        this.ensureDemoUsers();
        this.mount();
        this.bindEvents();
    }

    ensureDemoUsers() {
        if (!localStorage.getItem('astra_demo_users') && typeof DEMO_DATA !== 'undefined' && DEMO_DATA.astronauts) {
            const defaultUsers = DEMO_DATA.astronauts.map((ast, idx) => ({
                id: ast.id,
                email: ast.email || `${ast.name.toLowerCase().replace(/\s+/g, '')}@astra.space`,
                fullName: ast.name,
                role: idx === 0 ? 'MEDICAL_OFFICER' : 'Astronaut',
                avatar: ast.avatar || '👨‍🚀'
            }));
            localStorage.setItem('astra_demo_users', JSON.stringify(defaultUsers));
        }
    }

    render() {
        const currentUser = window.authService ? window.authService.getCurrentUser() : null;

        return `
            <header class="astra-global-header">
                <div style="display: flex; align-items: center; gap: 24px;">
                    <a href="index.html" class="header-brand">
                        <div class="brand-logo-box">⚡</div>
                        <div class="brand-text">
                            <h1>ASTRA Health</h1>
                            <span>Mission Health System</span>
                        </div>
                    </a>
                    <div class="header-mission-badge" style="display: flex; align-items: center; gap: 8px; font-size: 0.8rem; border-left: 1px solid var(--border-color); padding-left: 20px; color: var(--text-muted);">
                        <span>Misiune:</span> <strong style="color: var(--accent-cyan); font-family: monospace;">ARTEMIS-IV</strong>
                    </div>
                </div>
                <div class="header-auth-section" id="headerAuthContainer">
                    ${currentUser ? this.renderUserPill(currentUser) : this.renderAuthButtons()}
                </div>
            </header>
            ${this.renderSwitchModal()}
        `;
    }

    renderUserPill(currentUser) {
        let roleDisplay = currentUser.role || 'Astronaut';
        if (roleDisplay === 'MEDICAL_OFFICER') roleDisplay = 'Medical Staff';
        else if (roleDisplay === 'MISSION_COMMANDER') roleDisplay = 'Commander';
        else if (roleDisplay === 'ADMINISTRATOR') roleDisplay = 'Administrator';

        return `
            <div class="user-profile-pill" id="profilePillToggle">
                <div class="user-meta">
                    <span class="u-name">${currentUser.fullName || currentUser.email}</span>
                    <span class="u-role">${roleDisplay}</span>
                </div>
                <div class="user-avatar-icon">
                    ${currentUser.avatar || '👨‍🚀'}
                </div>
                <span class="dropdown-arrow">▼</span>
            </div>
            <div class="profile-dropdown-menu" id="profileDropdownMenu">
                <button class="dropdown-item" id="openSwitchModalBtn" style="color: var(--accent-cyan);">
                    🔄 Switch Account
                </button>
                <div class="dropdown-divider"></div>
                <a href="settings.html" class="dropdown-item">⚙️ Settings</a>
                <button class="dropdown-item logout-item" id="headerLogoutBtn">🚪 Log out</button>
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
        let users = [];
        try {
            users = JSON.parse(localStorage.getItem('astra_demo_users') || '[]');
        } catch(e) {}

        const currentUser = window.authService ? window.authService.getCurrentUser() : null;

        let userCardsHTML = users.map(u => {
            const isCurrent = currentUser && (currentUser.email === u.email || currentUser.id === u.id);
            return `
                <div class="switch-account-card ${isCurrent ? 'current-active-card' : ''}">
                    <div style="display: flex; align-items: center; gap: 12px; cursor: pointer; flex-grow: 1;" class="select-account-trigger" data-email="${u.email || u.id}">
                        <div style="font-size: 1.5rem; background: rgba(0,240,255,0.1); padding: 8px; border-radius: 50%;">${u.avatar || '👨‍🚀'}</div>
                        <div>
                            <div style="font-weight: 600; color: var(--text-main);">${u.fullName || u.name}</div>
                            <div style="font-size: 0.75rem; color: var(--text-muted); font-family: monospace;">${u.email} (${u.role || 'Astronaut'})</div>
                        </div>
                    </div>
                    ${!isCurrent ? `<button class="btn-delete-account" data-email="${u.email || u.id}" title="Șterge contul">🗑️</button>` : `<span style="font-size: 0.7rem; color: var(--accent-cyan); font-family: monospace; background: rgba(0,240,255,0.1); padding: 4px 8px; border-radius: 4px;">ACTIV</span>`}
                </div>
            `;
        }).join('');

        return `
            <div id="switchAccountModal" class="astra-modal-overlay" style="display: none;">
                <div class="astra-modal-content">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                        <h3 style="margin: 0; color: var(--text-main); font-size: 1.2rem;">🔄 Comută sau Gestionează Conturile</h3>
                        <button id="closeSwitchModalBtn" style="background: none; border: none; color: var(--text-muted); font-size: 1.2rem; cursor: pointer;">✕</button>
                    </div>
                    
                    <div style="max-height: 250px; overflow-y: auto; display: flex; flex-direction: column; gap: 10px; margin-bottom: 20px;">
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
        document.querySelectorAll('header:not(.astra-global-header), .mission-info, .astronaut-selector').forEach(el => {
            if (!el.closest('aside')) {
                el.remove();
            }
        });

        let existingHeader = document.querySelector('.astra-global-header');
        let existingModal = document.getElementById('switchAccountModal');
        if (existingModal) existingModal.remove();

        if (existingHeader) {
            existingHeader.outerHTML = this.render();
        } else {
            const mainEl = document.querySelector('main') || document.body;
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = this.render();
            mainEl.insertBefore(tempDiv.firstElementChild, mainEl.firstChild);
            // Inserează și modalul la sfârșitul body-ului
            document.body.insertAdjacentHTML('beforeend', this.renderSwitchModal().match(/<div id="switchAccountModal"[^>]*>[\s\S]*<\/div>\s*<\/div>/)[0]);
        }
    }

    bindEvents() {
        if (window._headerEventsBound) return;
        window._headerEventsBound = true;

        document.addEventListener('click', (e) => {
            const pill = document.getElementById('profilePillToggle');
            const menu = document.getElementById('profileDropdownMenu');
            if (!menu) return;

            if (pill && (pill === e.target || pill.contains(e.target))) {
                menu.classList.toggle('show');
            } else if (!menu.contains(e.target)) {
                menu.classList.remove('show');
            }
        });

        // Deschidere / Închidere Modal Switch
        document.addEventListener('click', (e) => {
            const modal = document.getElementById('switchAccountModal');
            if (!modal) return;

            if (e.target && e.target.id === 'openSwitchModalBtn') {
                document.getElementById('profileDropdownMenu')?.classList.remove('show');
                modal.style.display = 'flex';
            }
            if (e.target && (e.target.id === 'closeSwitchModalBtn' || e.target === modal)) {
                modal.style.display = 'none';
            }
        });

        // Selectare cont existent din modal
        document.addEventListener('click', (e) => {
            const trigger = e.target.closest('.select-account-trigger');
            if (trigger) {
                const targetEmail = trigger.getAttribute('data-email');
                let users = [];
                try {
                    users = JSON.parse(localStorage.getItem('astra_demo_users') || '[]');
                } catch(err) {}

                const selectedUser = users.find(u => u.email === targetEmail || u.id === targetEmail);
                if (selectedUser) {
                    localStorage.setItem('astra_current_user', JSON.stringify(selectedUser));
                    window.dispatchEvent(new Event('storage'));
                    window.location.reload();
                }
            }
        });

        // Ștergere cont din listă
        document.addEventListener('click', (e) => {
            const deleteBtn = e.target.closest('.btn-delete-account');
            if (deleteBtn) {
                const targetEmail = deleteBtn.getAttribute('data-email');
                let users = [];
                try {
                    users = JSON.parse(localStorage.getItem('astra_demo_users') || '[]');
                } catch(err) {}

                users = users.filter(u => u.email !== targetEmail && u.id !== targetEmail);
                localStorage.setItem('astra_demo_users', JSON.stringify(users));
                this.mount(); // Reîmprospătează interfața modalului
            }
        });

        // Adăugare cont nou / Conectare rapidă
        document.addEventListener('click', (e) => {
            if (e.target && e.target.id === 'quickAddAccountBtn') {
                const emailInput = document.getElementById('quickAddEmail');
                const email = emailInput ? emailInput.value.trim() : '';
                if (!email) return;

                let users = [];
                try {
                    users = JSON.parse(localStorage.getItem('astra_demo_users') || '[]');
                } catch(err) {}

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

                localStorage.setItem('astra_current_user', JSON.stringify(existing));
                window.dispatchEvent(new Event('storage'));
                window.location.reload();
            }
        });

        // Logout
        document.addEventListener('click', (e) => {
            if (e.target && e.target.id === 'headerLogoutBtn') {
                e.preventDefault();
                if (window.authService) {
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
}

document.addEventListener('DOMContentLoaded', () => {
    if (!window.globalHeaderInstance) {
        window.globalHeaderInstance = new GlobalHeader();
    }
});