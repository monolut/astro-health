class AstroCharacter {
    static markup() {
        return `<svg class="astro-robot" viewBox="0 0 120 142" role="img" aria-label="ASTRO, space health robot" xmlns="http://www.w3.org/2000/svg">
            <defs>
                <linearGradient id="astro-shell" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#aebfd2"/></linearGradient>
                <linearGradient id="astro-body" x1="0" y1="0" x2="0.9" y2="1"><stop stop-color="#f5f8fb"/><stop offset="1" stop-color="#9eafc3"/></linearGradient>
                <filter id="astro-shadow" x="-40%" y="-40%" width="180%" height="190%"><feDropShadow dx="0" dy="5" stdDeviation="4" flood-color="#020817" flood-opacity=".55"/></filter>
            </defs>
            <g class="astro-robot__antenna"><path d="M60 19V10" stroke="#b8ccde" stroke-width="4" stroke-linecap="round"/><circle cx="60" cy="7" r="5" fill="#45e8fa" stroke="#d7ffff" stroke-width="2"/></g>
            <g filter="url(#astro-shadow)">
                <path d="M17 45a7 7 0 0 1 7-7h5v29h-5a7 7 0 0 1-7-7z" fill="#8398ad" stroke="#d8e7f2" stroke-width="2"/><path d="M91 38h5a7 7 0 0 1 7 7v15a7 7 0 0 1-7 7h-5z" fill="#8398ad" stroke="#d8e7f2" stroke-width="2"/><circle cx="21" cy="52" r="2" fill="#42e7f5"/><circle cx="99" cy="52" r="2" fill="#42e7f5"/>
                <rect x="25" y="19" width="70" height="58" rx="20" fill="url(#astro-shell)" stroke="#eef8ff" stroke-width="2"/>
                <rect x="31" y="27" width="58" height="40" rx="14" fill="#10253d" stroke="#31d7ed" stroke-opacity=".65" stroke-width="2"/>
                <g class="astro-robot__face"><g class="astro-robot__eyes"><ellipse class="astro-eye" cx="48" cy="46" rx="5.5" ry="7"/><ellipse class="astro-eye" cx="72" cy="46" rx="5.5" ry="7"/><circle cx="50" cy="44" r="1.4" fill="#f3ffff"/><circle cx="74" cy="44" r="1.4" fill="#f3ffff"/></g><path class="astro-mouth" d="M51 57q9 8 18 0" fill="none" stroke="#7af4ff" stroke-width="2.4" stroke-linecap="round"/></g>
                <path d="M39 76h32l10 13v29q0 8-8 8H37q-8 0-8-8V89z" fill="url(#astro-body)" stroke="#f0f8ff" stroke-width="2"/>
                <rect x="42" y="87" width="36" height="22" rx="8" fill="#183453" stroke="#50ddec" stroke-width="1.6"/><path d="M50 97h20" stroke="#42dfee" stroke-width="2" stroke-linecap="round"/><circle cx="60" cy="102" r="2" fill="#e8ffff"/>
                <path class="astro-arm astro-arm--left" d="M29 92 20 99v16l9 3" fill="none" stroke="#a9bbcd" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><g class="astro-wave-arm"><path class="astro-arm" d="M81 92l9 7v16l-9 3" fill="none" stroke="#a9bbcd" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="90" cy="115" r="5" fill="#56d7e9"/></g><circle cx="20" cy="115" r="5" fill="#56d7e9"/>
                <path d="M42 126v7h-8M68 126v7h8" fill="none" stroke="#b6c7d6" stroke-width="6" stroke-linecap="round"/><path d="M33 135h12M67 135h12" stroke="#45d7e8" stroke-width="3" stroke-linecap="round"/>
            </g>
        </svg>`;
    }
}
window.AstroCharacter = AstroCharacter;
