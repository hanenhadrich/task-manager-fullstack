/*
 * TaskFlow API configuration.
 * Local development uses localhost. Before deploying, replace the production
 * URL below with the exact Render service URL (no trailing slash).
 */
(function configureTaskFlowApi() {
    const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);

    const productionApiUrl = "https://YOUR-RENDER-SERVICE.onrender.com";

    window.TASKFLOW_API_URL = isLocal
        ? "http://127.0.0.1:5000"
        : productionApiUrl;
})();