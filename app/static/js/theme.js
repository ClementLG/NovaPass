(function () {
    const LIGHT_THEME = 'bumblebee';
    const DARK_THEME = 'luxury';
    const STORAGE_KEY = 'novapass-theme';

    const getStoredTheme = () => {
        try {
            const val = window.localStorage.getItem(STORAGE_KEY);
            return val === LIGHT_THEME || val === DARK_THEME ? val : null;
        } catch {
            return null;
        }
    };

    const applyTheme = (theme) => {
        document.documentElement.setAttribute('data-theme', theme);
    };

    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');
    const initialTheme = getStoredTheme() || (prefersDark.matches ? DARK_THEME : LIGHT_THEME);
    applyTheme(initialTheme);

    prefersDark.addEventListener('change', (e) => {
        if (!getStoredTheme()) {
            applyTheme(e.matches ? DARK_THEME : LIGHT_THEME);
        }
    });

    window.NovaPassTheme = {
        LIGHT_THEME,
        DARK_THEME,
        getCurrent: () => document.documentElement.getAttribute('data-theme') || LIGHT_THEME,
        toggle: () => {
            const next = document.documentElement.getAttribute('data-theme') === DARK_THEME
                ? LIGHT_THEME
                : DARK_THEME;
            applyTheme(next);
            try {
                window.localStorage.setItem(STORAGE_KEY, next);
            } catch {
                // Ignore storage restrictions in private browsing
            }
            return next;
        },
    };
})();
