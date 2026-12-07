(() => {
    "use strict";

    const THEME_STORAGE_KEY = "genshinBuildPlannerTheme";
    const THEME_COLORS = {
        light: "#F4F5F7",
        dark: "#12151C"
    };

    function getSavedTheme() {
        try {
            const saved = localStorage.getItem(THEME_STORAGE_KEY);
            return saved === "dark" || saved === "light" ? saved : null;
        } catch (error) {
            return null;
        }
    }

    function getSystemTheme() {
        if (
            window.matchMedia &&
            window.matchMedia("(prefers-color-scheme: dark)").matches
        ) {
            return "dark";
        }
        return "light";
    }

    function resolveInitialTheme() {
        return getSavedTheme() || getSystemTheme();
    }

    function updateMetaThemeColor(theme) {
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) {
            meta.setAttribute(
                "content",
                THEME_COLORS[theme] || THEME_COLORS.light
            );
        }
    }

    function updateToggleButton(theme) {
        const button = document.getElementById("themeToggleButton");
        if (!button) {
            return;
        }

        const isDark = theme === "dark";
        const label = isDark
            ? "Switch to light theme"
            : "Switch to dark theme";

        button.setAttribute("aria-pressed", String(isDark));
        button.setAttribute("aria-label", label);
        button.setAttribute("title", label);

        const textSpan = button.querySelector(".theme-toggle-text");
        if (textSpan) {
            textSpan.textContent = isDark ? "Light" : "Dark";
        }
    }

    function applyTheme(theme, { persist = false } = {}) {
        const normalized = theme === "dark" ? "dark" : "light";
        document.documentElement.setAttribute("data-theme", normalized);
        updateMetaThemeColor(normalized);
        updateToggleButton(normalized);

        if (persist) {
            try {
                localStorage.setItem(THEME_STORAGE_KEY, normalized);
            } catch (error) {
                // Ignore storage errors in restricted browsing modes
            }
        }
    }

    function initThemeToggle() {
        const currentTheme =
            document.documentElement.getAttribute("data-theme") ||
            resolveInitialTheme();

        applyTheme(currentTheme, { persist: false });

        const button = document.getElementById("themeToggleButton");
        if (button) {
            button.addEventListener("click", () => {
                const active =
                    document.documentElement.getAttribute("data-theme") === "dark"
                        ? "dark"
                        : "light";
                const nextTheme = active === "dark" ? "light" : "dark";
                applyTheme(nextTheme, { persist: true });
            });
        }

        if (window.matchMedia) {
            const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
            const handleSystemChange = event => {
                if (!getSavedTheme()) {
                    applyTheme(event.matches ? "dark" : "light", {
                        persist: false
                    });
                }
            };

            if (typeof mediaQuery.addEventListener === "function") {
                mediaQuery.addEventListener("change", handleSystemChange);
            } else if (typeof mediaQuery.addListener === "function") {
                mediaQuery.addListener(handleSystemChange);
            }
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initThemeToggle);
    } else {
        initThemeToggle();
    }
})();
