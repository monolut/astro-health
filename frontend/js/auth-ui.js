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
            toggle.setAttribute('aria-label', visible ? 'Ascunde parola' : 'Arată parola');
            toggle.textContent = visible ? 'Ascunde' : 'Arată';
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
        if (status === 400) return 'Unele date necesită atenție. Verifică informațiile și încearcă din nou.';
        if (status === 401) return flow === 'login'
            ? 'Adresa de email sau parola sunt incorecte. Verifică datele și încearcă din nou.'
            : 'Nu am putut verifica datele. Verifică informațiile și încearcă din nou.';
        if (status === 403) return 'Tipul de cont nu poate fi înregistrat cu setările actuale de acces.';
        if (status === 409) return 'Contul sau codul de acces pentru echipaj există deja. Verifică datele sau contactează administratorul misiunii.';
        if (status >= 500) return 'Serviciul de autentificare este temporar indisponibil. Încearcă din nou în câteva momente.';

        const message = String(error?.message || '');
        if (message.includes('Emailul sau parola demo nu sunt corecte')) return 'Adresa de email sau parola sunt incorecte. Verifică datele și încearcă din nou.';
        if (message.includes('Înregistrarea medicilor este disponibilă doar prin backend')) return 'Înregistrarea medicilor necesită backend-ul activ. Activează autentificarea prin backend și încearcă din nou.';
        if (message.includes('Există deja un cont demo')) return 'Există deja un cont cu această adresă de email. Autentifică-te sau folosește altă adresă.';
        if (message.includes('Backendul ASTRA nu este disponibil')) return 'Serviciul de autentificare nu este disponibil. Verifică dacă backend-ul AstroHealth rulează.';
        if (message.includes('Autentificarea demo necesită localhost')) return 'Autentificarea demo necesită localhost sau o conexiune securizată.';
        return flow === 'signup'
            ? 'Nu am putut crea contul. Verifică datele și încearcă din nou sau contactează administratorul misiunii.'
            : 'Autentificarea nu a reușit. Verifică datele și încearcă din nou.';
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
