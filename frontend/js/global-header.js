/**
 * ASTRA Health - Global Header Component & Auth Synchronization
 */
class GlobalHeader {
    constructor() {
        this.mount();
        this.bindEvents();
    }

    render() {
        const currentUser = window.authService ? window.authService.getCurrentUser() : null;

        let authRightHTML = '';
        if (currentUser) {
            // Mapare rol pentru afișare prietenoasă
            let roleDisplay = currentUser.role || 'Astronaut';
            if (roleDisplay === 'MEDICAL_OFFICER') roleDisplay = 'Medical Staff';
            else if (roleDisplay === 'MISSION_COMMANDER') roleDisplay = 'Commander';
            else if (roleDisplay === 'ADMINISTRATOR') roleDisplay = 'Administrator';

            authRightHTML = `
                <div class="user-profile-pill" id="profilePillToggle">
                    <div class="user-meta">
                        <span class="u-name">${currentUser.fullName || currentUser.email}</span>
                        <span class="u-role">${roleDisplay}</span>
                    </div>
                    <div class="user-avatar-icon">
                        ${currentUser.avatar || '👤'}
                    </div>
                    <span class="dropdown-arrow">▼</span>
                </div>
                <div class="profile-dropdown-menu" id="profileDropdownMenu">
                    <a href="settings.html" class="dropdown-item">⚙️ Settings</a>
                    <div class="dropdown-divider"></div>
                    <button class="dropdown-item logout-item" id="headerLogoutBtn">🚪 Log out</button>
                </div>
            `;
        } else {
            authRightHTML = `
                <a href="login.html" class="btn-auth-login">Log in</a>
                <a href="signup.html" class="btn-auth-signup">Sign up</a>
            `;
        }

        return `
            <header class="astra-global-header">
                <a href="index.html" class="header-brand">
                    <div class="brand-logo-box">⚡</div>
                    <div class="brand-text">
                        <h1>ASTRA Health</h1>
                        <span>Mission Health System</span>
                    </div>
                </a>
                <div class="header-auth-section" id="headerAuthContainer">
                    ${authRightHTML}
                </div>
            </header>
        `;
    }

    mount() {
        // Caută dacă există deja un header global, dacă nu, îl inserează la începutul elementului <main> sau <body>
        let existingHeader = document.querySelector('.astra-global-header');
        if (existingHeader) {
            existingHeader.outerHTML = this.render();
        } else {
            const mainEl = document.querySelector('main') || document.body;
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = this.render();
            mainEl.insertBefore(tempDiv.firstElementChild, mainEl.firstChild);
        }
    }

    bindEvents() {
        // Gestionare Dropdown Toggle
        document.addEventListener('click', (e) => {
            const pill = document.getElementById('profilePillToggle');
            const menu = document.getElementById('profileDropdownMenu');
            if (!menu) return;

            if (pill && pill.contains(e.target)) {
                menu.classList.toggle('show');
            } else if (!menu.contains(e.target)) {
                menu.classList.remove('show');
            }
        });

        // Gestionare Logout din Header
        document.addEventListener('click', (e) => {
            if (e.target && e.target.id === 'headerLogoutBtn') {
                e.preventDefault();
                if (window.authService) {
                    window.authService.logout();
                } else {
                    localStorage.removeItem('astra_current_user');
                    localStorage.removeItem('astra_auth_token');
                }
                window.location.href = 'login.html';
            }
        });

        // Ascultă modificările de stocare (sincronizare multi-tab / pagini)
        window.addEventListener('storage', () => {
            this.mount();
        });
    }
}

// Inițializare automată la încărcarea DOM-ului
document.addEventListener('DOMContentLoaded', () => {
    window.globalHeaderInstance = new GlobalHeader();
});