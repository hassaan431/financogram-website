document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.querySelector('.navbar #mobile-menu');
    if (!toggle) return;

    const navigation = toggle.closest('.navbar');
    const label = toggle.querySelector('.menu-toggle-label');
    const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
    const setOpen = open => {
        toggle.setAttribute('aria-expanded', String(open));
        label.textContent = open ? 'Close' : 'Menu';
    };

    toggle.addEventListener('click', () => setOpen(!isOpen()));
    navigation.addEventListener('keydown', event => {
        if (event.key === 'Escape' && isOpen()) {
            event.preventDefault();
            setOpen(false);
            toggle.focus();
        }
    });
    window.matchMedia('(min-width: 800px)').addEventListener('change', () => setOpen(false));
    window.addEventListener('pageshow', event => {
        if (event.persisted) setOpen(false);
    });

    toggle.hidden = false;
});

// Unified Theme Enforcement (Strict Pakistan Green & Pure White)
try {
    localStorage.removeItem('theme');
    localStorage.setItem('theme', 'dark');
} catch (e) {}
document.documentElement.setAttribute('data-theme', 'dark');


// Initialize AOS (Animate On Scroll)
document.addEventListener("DOMContentLoaded", () => {
    AOS.init({ once: true, offset: 50, duration: 600, easing: 'ease-out-cubic' });
});

// Load PostHog Web Analytics
(function() {
    if (!window.FinancoAnalytics) {
        const isSubdir = window.location.pathname.includes('/calculators/') || window.location.pathname.includes('/learn/');
        const script = document.createElement('script');
        script.src = (isSubdir ? '../' : '') + 'js/analytics.js';
        script.async = true;
        document.head.appendChild(script);
    }
})();

// Initialize Swup for SPA page transitions
document.addEventListener("DOMContentLoaded", () => {
    if (typeof Swup !== 'undefined') {
        const swup = new Swup({
            plugins: [new SwupScriptsPlugin({ optin: true })]
        });
        
        swup.hooks.on('page:view', () => {
            AOS.refresh();
            if (window.posthog && typeof window.posthog.capture === 'function') {
                window.posthog.capture('$pageview');
            }
            if (typeof window.va === 'function') {
                window.va('event', { name: 'page_view', data: { path: window.location.pathname } });
            }
        });
    }
});
