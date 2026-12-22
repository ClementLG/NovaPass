(function () {
    const lightTheme = 'bumblebee';
    const darkTheme = 'luxury';

    const applyTheme = (isDark) => {
        const theme = isDark ? darkTheme : lightTheme;
        document.documentElement.setAttribute('data-theme', theme);
    };

    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)');
    applyTheme(prefersDark.matches);

    prefersDark.addEventListener('change', (e) => {
        applyTheme(e.matches);
    });
})();
