class AstroAuthUI {
    constructor() {
        document.querySelectorAll('[data-astro-character]').forEach(mount => {
            if (window.AstroCharacter) mount.innerHTML = window.AstroCharacter.markup();
        });

        document.addEventListener('click', event => {
            const toggle = event.target.closest('[data-password-toggle]');
            if (!toggle) return;
            const input = document.getElementById(toggle.dataset.passwordToggle);
            if (!input) return;
            const visible = input.type === 'password';
            input.type = visible ? 'text' : 'password';
            toggle.setAttribute('aria-pressed', String(visible));
            toggle.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
            toggle.textContent = visible ? 'Hide' : 'Show';
            input.focus({preventScroll: true});
        });

        document.addEventListener('input', event => {
            if (event.target.matches('.auth-form input, .auth-form select')) {
                event.target.removeAttribute('aria-invalid');
                const form = event.target.closest('form');
                const alert = form?.querySelector('.auth-alert:not(.auth-alert--info)');
                alert?.classList.remove('is-visible');
                alert?.removeAttribute('role');
            }
        });
    }

    formatError(error, flow = 'login') {
        console.error(`AstroHealth ${flow} failed`, error);
        const status = Number(error?.status);
        if (status === 400) return 'Some fields need attention. Please check your information and try again.';
        if (status === 401) return flow === 'login'
            ? 'Incorrect email address or password. Please check your details and try again.'
            : 'We could not verify your details. Please check your information and try again.';
        if (status === 403) return 'This account type cannot be registered with the current access settings.';
        if (status === 409) return 'This account or crew access code already exists. Check your details or contact the mission administrator.';
        if (status >= 500) return 'The authentication service is temporarily unavailable. Please try again in a few moments.';

        const message = String(error?.message || '');
        if (message.includes('Incorrect demo email or password') || message.includes('Emailul sau parola demo nu sunt corecte')) {
            return 'Incorrect email address or password. Please check your details and try again.';
        }
        if (message.includes('Doctor registration is only available through the backend') || message.includes('Înregistrarea medicilor este disponibilă doar prin backend')) {
            return 'Doctor registration requires an active backend. Enable backend authentication and try again.';
        }
        if (message.includes('A demo account already exists') || message.includes('Există deja un cont demo')) {
            return 'An account with this email address already exists. Sign in or use a different address.';
        }
        if (message.includes('ASTRA backend is unavailable') || message.includes('Backendul ASTRA nu este disponibil')) {
            return 'The authentication service is unavailable. Check if the AstroHealth backend is running.';
        }
        if (message.includes('Demo sign-in requires localhost') || message.includes('Autentificarea demo necesită localhost')) {
            return 'Demo sign-in requires localhost or a secure connection.';
        }
        return flow === 'signup'
            ? 'Could not create the account. Check your details and try again, or contact the mission administrator.'
            : 'Sign-in failed. Please check your details and try again.';
    }

    showError(element, error, flow) {
        if (!element) return;
        element.textContent = this.formatError(error, flow);
        element.classList.add('is-visible');
        element.setAttribute('role', 'alert');
        element.setAttribute('aria-live', 'assertive');
    }

    setBusy(form, busy, loadingText) {
        const button = form?.querySelector('[type="submit"]');
        if (!button) return;
        if (busy) {
            button.dataset.idleMarkup = button.innerHTML;
            button.disabled = true;
            button.setAttribute('aria-busy', 'true');
            button.textContent = loadingText;
        } else {
            button.disabled = false;
            button.removeAttribute('aria-busy');
            if (button.dataset.idleMarkup) button.innerHTML = button.dataset.idleMarkup;
        }
    }
}

window.authUI = new AstroAuthUI();