(() => {
    "use strict";

    const LOCAL_API_BASE_URL = "http://localhost:3000";

    // Set this to your deployed Render backend URL (without a trailing slash)
    // Example: "https://genshin-build-planner-api.onrender.com"
    const PRODUCTION_API_BASE_URL = "https://genshin-build-planner.onrender.com";

    const hostname = String(window.location.hostname || "").toLowerCase();
    const isLocalHost =
        hostname === "localhost" ||
        hostname === "127.0.0.1" ||
        hostname === "[::1]";

    const apiBaseUrl = (
        isLocalHost ? LOCAL_API_BASE_URL : PRODUCTION_API_BASE_URL
    ).replace(/\/+$/, "");

    window.APP_CONFIG = Object.freeze({
        API_BASE_URL: apiBaseUrl,
        LOCAL_API_BASE_URL,
        PRODUCTION_API_BASE_URL,
        IS_LOCAL_HOST: isLocalHost
    });
})();
