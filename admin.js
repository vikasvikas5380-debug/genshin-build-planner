(() => {
    "use strict";

    const TOKEN_STORAGE_KEY = "genshinPlannerAdminToken";

    let feedbackItems = [];
    let activeFeedbackId = null;
    let pendingDeleteId = null;
    let searchDebounceTimer = null;

    function getApiBaseUrl() {
        if (
            window.APP_CONFIG &&
            typeof window.APP_CONFIG.API_BASE_URL === "string"
        ) {
            return window.APP_CONFIG.API_BASE_URL.trim().replace(/\/+$/, "");
        }

        const hostname = String(window.location.hostname || "").toLowerCase();
        if (
            hostname === "localhost" ||
            hostname === "127.0.0.1" ||
            hostname === "[::1]"
        ) {
            return "http://localhost:3000";
        }

        return "";
    }

    function getStoredToken() {
        try {
            return sessionStorage.getItem(TOKEN_STORAGE_KEY) || "";
        } catch (error) {
            return "";
        }
    }

    function setStoredToken(token) {
        try {
            if (token) {
                sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
            } else {
                sessionStorage.removeItem(TOKEN_STORAGE_KEY);
            }
        } catch (error) {
            // Ignore storage errors in restricted browsing modes
        }
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => {
            const entities = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            };
            return entities[char];
        });
    }

    function formatDate(value) {
        if (!value) {
            return "Unknown date";
        }

        const date = new Date(value);
        if (Number.isNaN(date.getTime())) {
            return "Unknown date";
        }

        return date.toLocaleString(undefined, {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    }

    function formatRating(rating) {
        if (typeof rating !== "number" || rating < 1 || rating > 5) {
            return '<span class="admin-rating-muted">Not rated</span>';
        }

        return `${"★".repeat(rating)} <span class="admin-rating-muted">(${rating}/5)</span>`;
    }

    function formatRatingPlain(rating) {
        if (typeof rating !== "number" || rating < 1 || rating > 5) {
            return "Not rated";
        }

        return `${"★".repeat(rating)} (${rating}/5)`;
    }

    function normalizeStatus(status) {
        const value = String(status || "new").toLowerCase();
        if (value === "reviewed" || value === "resolved") {
            return value;
        }
        return "new";
    }

    function updateEnvironmentBadge() {
        const badge = document.getElementById("adminEnvBadge");
        if (!badge) {
            return;
        }

        const apiBase = getApiBaseUrl();
        if (!apiBase) {
            badge.textContent = "API URL Not Set";
            return;
        }

        badge.textContent = window.APP_CONFIG?.IS_LOCAL_HOST
            ? `Local API · ${apiBase.replace(/^https?:\/\//, "")}`
            : "Production API";
    }

    function showLoginError(message) {
        const box = document.getElementById("adminLoginError");
        if (!box) {
            return;
        }

        if (!message) {
            box.textContent = "";
            box.hidden = true;
            return;
        }

        box.textContent = message;
        box.hidden = false;
    }

    function showDashboardNotice(message, type = "success") {
        const notice = document.getElementById("adminNotice");
        if (!notice) {
            return;
        }

        if (!message) {
            notice.textContent = "";
            notice.hidden = true;
            notice.className = "admin-alert";
            return;
        }

        notice.textContent = message;
        notice.className =
            type === "error"
                ? "admin-alert admin-alert-error"
                : "admin-alert admin-alert-success";
        notice.hidden = false;
    }

    function showLoginView(errorMessage = "") {
        const loginSection = document.getElementById("adminLoginSection");
        const dashboardSection = document.getElementById("adminDashboardSection");
        const logoutButton = document.getElementById("adminLogoutButton");

        closeDetailModal();
        closeDeleteModal();

        if (loginSection) {
            loginSection.hidden = false;
        }
        if (dashboardSection) {
            dashboardSection.hidden = true;
        }
        if (logoutButton) {
            logoutButton.hidden = true;
        }

        showDashboardNotice("");
        showLoginError(errorMessage);
    }

    function showDashboardView() {
        const loginSection = document.getElementById("adminLoginSection");
        const dashboardSection = document.getElementById("adminDashboardSection");
        const logoutButton = document.getElementById("adminLogoutButton");

        if (loginSection) {
            loginSection.hidden = true;
        }
        if (dashboardSection) {
            dashboardSection.hidden = false;
        }
        if (logoutButton) {
            logoutButton.hidden = false;
        }

        showLoginError("");
    }

    async function apiRequest(path, options = {}) {
        const apiBase = getApiBaseUrl();
        if (!apiBase) {
            throw new Error("Backend API base URL is not configured in config.js.");
        }

        const headers = {
            ...(options.headers || {})
        };

        if (options.body !== undefined && !headers["Content-Type"]) {
            headers["Content-Type"] = "application/json";
        }

        if (options.auth !== false) {
            const token = getStoredToken();
            if (!token) {
                const err = new Error("Unauthorized. Please sign in as administrator.");
                err.status = 401;
                throw err;
            }
            headers.Authorization = `Bearer ${token}`;
        }

        let response;
        try {
            response = await fetch(`${apiBase}${path}`, {
                ...options,
                headers
            });
        } catch (networkError) {
            throw new Error(
                "Unable to reach the backend server. Check that the backend is running and try again."
            );
        }

        let data = null;
        try {
            data = await response.json();
        } catch (parseError) {
            data = null;
        }

        if (response.status === 401 && options.auth !== false) {
            setStoredToken("");
            showLoginView(data?.message || "Session expired. Please sign in again.");
            const err = new Error(data?.message || "Unauthorized");
            err.status = 401;
            throw err;
        }

        if (!response.ok || !data?.success) {
            const err = new Error(
                data?.message || `Request failed with status ${response.status}.`
            );
            err.status = response.status;
            throw err;
        }

        return data;
    }

    function renderStats(stats) {
        document.getElementById("statTotal").textContent = String(stats?.total ?? 0);
        document.getElementById("statNew").textContent = String(stats?.new ?? 0);
        document.getElementById("statReviewed").textContent = String(stats?.reviewed ?? 0);
        document.getElementById("statResolved").textContent = String(stats?.resolved ?? 0);
    }

    function setListViewState(state, errorMessage = "") {
        const loading = document.getElementById("adminLoadingState");
        const errorBox = document.getElementById("adminErrorState");
        const errorMsg = document.getElementById("adminErrorStateMessage");
        const emptyBox = document.getElementById("adminEmptyState");
        const tableWrap = document.getElementById("adminTableWrap");
        const cardList = document.getElementById("adminCardList");

        loading.hidden = state !== "loading";
        errorBox.hidden = state !== "error";
        emptyBox.hidden = state !== "empty";
        tableWrap.hidden = state !== "ready";
        cardList.hidden = state !== "ready";

        if (state === "error" && errorMsg) {
            errorMsg.textContent = errorMessage || "Unable to load feedback.";
        }

        if (state === "empty") {
            const hasFilters = Boolean(
                document.getElementById("adminSearchInput")?.value.trim() ||
                document.getElementById("adminCategoryFilter")?.value !== "All" ||
                document.getElementById("adminStatusFilter")?.value !== "All"
            );

            document.getElementById("adminEmptyTitle").textContent = hasFilters
                ? "No matching feedback found"
                : "No feedback submissions yet";
            document.getElementById("adminEmptyCopy").textContent = hasFilters
                ? "Try clearing or adjusting your search and filter criteria."
                : "Visitor feedback submitted from the main planner will appear here.";
        }
    }

    function buildStatusSelectMarkup(item) {
        const status = normalizeStatus(item.status);
        return `
            <select
                class="admin-status-select status-${status}"
                data-action="status"
                data-id="${escapeHTML(item._id)}"
                aria-label="Change status for ${escapeHTML(item.subject)}"
            >
                <option value="new" ${status === "new" ? "selected" : ""}>New</option>
                <option value="reviewed" ${status === "reviewed" ? "selected" : ""}>Reviewed</option>
                <option value="resolved" ${status === "resolved" ? "selected" : ""}>Resolved</option>
            </select>
        `;
    }

    function renderFeedbackList(items) {
        const tableBody = document.getElementById("adminTableBody");
        const cardList = document.getElementById("adminCardList");
        const resultCount = document.getElementById("adminResultCount");

        if (resultCount) {
            resultCount.textContent = `Showing ${items.length} submission${items.length === 1 ? "" : "s"}`;
        }

        if (!items.length) {
            tableBody.innerHTML = "";
            cardList.innerHTML = "";
            setListViewState("empty");
            return;
        }

        tableBody.innerHTML = items.map(item => {
            const visitorName = item.name ? escapeHTML(item.name) : "Anonymous";
            const visitorEmail = item.email
                ? `<small>${escapeHTML(item.email)}</small>`
                : "<small>No email</small>";

            return `
                <tr data-id="${escapeHTML(item._id)}">
                    <td class="admin-visitor-cell">
                        <strong>${visitorName}</strong>
                        ${visitorEmail}
                    </td>
                    <td>
                        <span class="admin-category-pill">${escapeHTML(item.category)}</span>
                    </td>
                    <td class="admin-subject-cell">
                        <span class="admin-subject-title">${escapeHTML(item.subject)}</span>
                        <span class="admin-subject-preview">${escapeHTML(item.description)}</span>
                    </td>
                    <td class="admin-rating-cell">${formatRating(item.rating)}</td>
                    <td class="admin-date-cell">${escapeHTML(formatDate(item.createdAt))}</td>
                    <td>${buildStatusSelectMarkup(item)}</td>
                    <td>
                        <div class="admin-row-actions">
                            <button
                                class="admin-btn admin-btn-secondary admin-btn-sm"
                                type="button"
                                data-action="view"
                                data-id="${escapeHTML(item._id)}"
                            >
                                View
                            </button>
                            <button
                                class="admin-btn admin-btn-danger admin-btn-sm"
                                type="button"
                                data-action="delete"
                                data-id="${escapeHTML(item._id)}"
                            >
                                Delete
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join("");

        cardList.innerHTML = items.map(item => {
            const visitorName = item.name ? escapeHTML(item.name) : "Anonymous";

            return `
                <article class="admin-feedback-card" data-id="${escapeHTML(item._id)}">
                    <div class="admin-feedback-card-top">
                        <div>
                            <span class="admin-category-pill">${escapeHTML(item.category)}</span>
                        </div>
                        ${buildStatusSelectMarkup(item)}
                    </div>
                    <h3>${escapeHTML(item.subject)}</h3>
                    <p class="admin-feedback-card-desc">${escapeHTML(item.description)}</p>
                    <div class="admin-feedback-card-meta">
                        <span><strong>By:</strong> ${visitorName}</span>
                        <span><strong>Rating:</strong> ${escapeHTML(formatRatingPlain(item.rating))}</span>
                        <span><strong>Date:</strong> ${escapeHTML(formatDate(item.createdAt))}</span>
                    </div>
                    <div class="admin-feedback-card-footer">
                        <button
                            class="admin-btn admin-btn-secondary admin-btn-sm"
                            type="button"
                            data-action="view"
                            data-id="${escapeHTML(item._id)}"
                        >
                            View Details
                        </button>
                        <button
                            class="admin-btn admin-btn-danger admin-btn-sm"
                            type="button"
                            data-action="delete"
                            data-id="${escapeHTML(item._id)}"
                        >
                            Delete
                        </button>
                    </div>
                </article>
            `;
        }).join("");

        setListViewState("ready");
    }

    async function fetchStats() {
        const data = await apiRequest("/api/admin/feedback/stats");
        renderStats(data.stats);
    }

    async function fetchFeedback() {
        const search = document.getElementById("adminSearchInput")?.value.trim() || "";
        const category = document.getElementById("adminCategoryFilter")?.value || "All";
        const status = document.getElementById("adminStatusFilter")?.value || "All";

        const params = new URLSearchParams();
        if (search) {
            params.set("search", search);
        }
        if (category && category !== "All") {
            params.set("category", category);
        }
        if (status && status !== "All") {
            params.set("status", status);
        }

        const queryString = params.toString();
        const path = queryString
            ? `/api/admin/feedback?${queryString}`
            : "/api/admin/feedback";

        const data = await apiRequest(path);
        feedbackItems = Array.isArray(data.items) ? data.items : [];
        renderFeedbackList(feedbackItems);
    }

    async function loadDashboardData() {
        setListViewState("loading");

        try {
            await Promise.all([fetchStats(), fetchFeedback()]);
        } catch (error) {
            if (error.status !== 401) {
                setListViewState("error", error.message);
            }
        }
    }

    async function updateFeedbackStatus(id, nextStatus, selectEl = null) {
        showDashboardNotice("");

        if (selectEl) {
            selectEl.disabled = true;
        }

        try {
            const data = await apiRequest(
                `/api/admin/feedback/${encodeURIComponent(id)}/status`,
                {
                    method: "PATCH",
                    body: JSON.stringify({ status: nextStatus })
                }
            );

            await Promise.all([fetchStats(), fetchFeedback()]);

            if (activeFeedbackId === id && data.item) {
                populateDetailModal(data.item);
            }

            showDashboardNotice(`Updated status to "${nextStatus}".`, "success");
        } catch (error) {
            if (error.status !== 401) {
                showDashboardNotice(error.message, "error");
                await fetchFeedback().catch(() => {});
            }
        } finally {
            if (selectEl) {
                selectEl.disabled = false;
            }
        }
    }

    function populateDetailModal(item) {
        activeFeedbackId = item._id;

        document.getElementById("detailCategoryBadge").textContent = item.category;
        document.getElementById("detailSubject").textContent = item.subject;
        document.getElementById("detailName").textContent = item.name || "Anonymous";
        document.getElementById("detailRating").textContent = formatRatingPlain(item.rating);
        document.getElementById("detailDate").textContent = formatDate(item.createdAt);
        document.getElementById("detailDescription").textContent = item.description;
        document.getElementById("detailStatusSelect").value = normalizeStatus(item.status);

        const emailEl = document.getElementById("detailEmail");
        if (item.email) {
            emailEl.innerHTML = `<a href="mailto:${escapeHTML(item.email)}">${escapeHTML(item.email)}</a>`;
        } else {
            emailEl.textContent = "Not provided";
        }
    }

    function openDetailModal(id) {
        const item = feedbackItems.find(entry => entry._id === id);
        if (!item) {
            return;
        }

        populateDetailModal(item);

        const modal = document.getElementById("adminDetailModal");
        modal.hidden = false;
        modal.setAttribute("aria-hidden", "false");
        document.body.classList.add("admin-modal-open");
        document.getElementById("detailCloseButton")?.focus();
    }

    function closeDetailModal() {
        const modal = document.getElementById("adminDetailModal");
        if (!modal || modal.hidden) {
            return;
        }

        modal.hidden = true;
        modal.setAttribute("aria-hidden", "true");
        activeFeedbackId = null;

        const deleteModal = document.getElementById("adminDeleteModal");
        if (!deleteModal || deleteModal.hidden) {
            document.body.classList.remove("admin-modal-open");
        }
    }

    function openDeleteModal(id) {
        const item = feedbackItems.find(entry => entry._id === id);
        if (!item) {
            return;
        }

        pendingDeleteId = id;
        document.getElementById("deleteTargetSubject").textContent = `"${item.subject}"`;

        const modal = document.getElementById("adminDeleteModal");
        modal.hidden = false;
        modal.setAttribute("aria-hidden", "false");
        document.body.classList.add("admin-modal-open");
        document.getElementById("deleteCancelButton")?.focus();
    }

    function closeDeleteModal() {
        const modal = document.getElementById("adminDeleteModal");
        if (!modal || modal.hidden) {
            return;
        }

        modal.hidden = true;
        modal.setAttribute("aria-hidden", "true");
        pendingDeleteId = null;

        const detailModal = document.getElementById("adminDetailModal");
        if (!detailModal || detailModal.hidden) {
            document.body.classList.remove("admin-modal-open");
        }
    }

    async function confirmDeleteFeedback() {
        if (!pendingDeleteId) {
            return;
        }

        const idToDelete = pendingDeleteId;
        const confirmBtn = document.getElementById("confirmDeleteButton");
        confirmBtn.disabled = true;
        confirmBtn.textContent = "Deleting...";

        try {
            await apiRequest(`/api/admin/feedback/${encodeURIComponent(idToDelete)}`, {
                method: "DELETE"
            });

            closeDeleteModal();
            if (activeFeedbackId === idToDelete) {
                closeDetailModal();
            }

            await Promise.all([fetchStats(), fetchFeedback()]);
            showDashboardNotice("Feedback entry deleted.", "success");
        } catch (error) {
            closeDeleteModal();
            if (error.status !== 401) {
                showDashboardNotice(error.message, "error");
            }
        } finally {
            confirmBtn.disabled = false;
            confirmBtn.textContent = "Delete Permanently";
        }
    }

    async function handleLoginSubmit(event) {
        event.preventDefault();
        showLoginError("");

        const secretInput = document.getElementById("adminSecretInput");
        const loginButton = document.getElementById("adminLoginButton");
        const label = loginButton?.querySelector(".admin-btn-label");
        const secret = String(secretInput?.value || "").trim();

        if (!secret) {
            showLoginError("Please enter your admin secret.");
            secretInput?.focus();
            return;
        }

        loginButton.disabled = true;
        loginButton.classList.add("is-loading");
        if (label) {
            label.textContent = "Signing In...";
        }

        try {
            const data = await apiRequest("/api/admin/login", {
                method: "POST",
                auth: false,
                body: JSON.stringify({ secret })
            });

            setStoredToken(data.token);
            if (secretInput) {
                secretInput.value = "";
            }
            showDashboardView();
            await loadDashboardData();
        } catch (error) {
            showLoginError(error.message);
        } finally {
            loginButton.disabled = false;
            loginButton.classList.remove("is-loading");
            if (label) {
                label.textContent = "Sign In to Dashboard";
            }
        }
    }

    async function handleLogout() {
        const token = getStoredToken();
        if (token) {
            await apiRequest("/api/admin/logout", { method: "POST" }).catch(() => {});
        }
        setStoredToken("");
        feedbackItems = [];
        showLoginView("");
        document.getElementById("adminSecretInput")?.focus();
    }

    function bindEvents() {
        document.getElementById("adminLoginForm")
            ?.addEventListener("submit", handleLoginSubmit);

        document.getElementById("adminToggleSecretButton")
            ?.addEventListener("click", () => {
                const input = document.getElementById("adminSecretInput");
                const toggle = document.getElementById("adminToggleSecretButton");
                if (!input || !toggle) {
                    return;
                }
                const showing = input.type === "text";
                input.type = showing ? "password" : "text";
                toggle.setAttribute("aria-pressed", String(!showing));
                toggle.setAttribute(
                    "aria-label",
                    showing ? "Show admin secret" : "Hide admin secret"
                );
            });

        document.getElementById("adminLogoutButton")
            ?.addEventListener("click", handleLogout);

        document.getElementById("adminRefreshButton")
            ?.addEventListener("click", () => {
                showDashboardNotice("");
                loadDashboardData();
            });

        document.getElementById("adminRetryButton")
            ?.addEventListener("click", loadDashboardData);

        document.getElementById("adminSearchInput")
            ?.addEventListener("input", () => {
                window.clearTimeout(searchDebounceTimer);
                searchDebounceTimer = window.setTimeout(() => {
                    fetchFeedback().catch(error => {
                        if (error.status !== 401) {
                            setListViewState("error", error.message);
                        }
                    });
                }, 220);
            });

        document.getElementById("adminCategoryFilter")
            ?.addEventListener("change", () => {
                fetchFeedback().catch(error => {
                    if (error.status !== 401) {
                        setListViewState("error", error.message);
                    }
                });
            });

        document.getElementById("adminStatusFilter")
            ?.addEventListener("change", () => {
                fetchFeedback().catch(error => {
                    if (error.status !== 401) {
                        setListViewState("error", error.message);
                    }
                });
            });

        document.getElementById("adminClearFiltersButton")
            ?.addEventListener("click", () => {
                document.getElementById("adminSearchInput").value = "";
                document.getElementById("adminCategoryFilter").value = "All";
                document.getElementById("adminStatusFilter").value = "All";
                fetchFeedback().catch(error => {
                    if (error.status !== 401) {
                        setListViewState("error", error.message);
                    }
                });
            });

        function handleListClick(event) {
            const btn = event.target.closest("[data-action]");
            if (!btn) {
                return;
            }
            const action = btn.dataset.action;
            const id = btn.dataset.id;

            if (action === "view") {
                openDetailModal(id);
            } else if (action === "delete") {
                openDeleteModal(id);
            }
        }

        function handleListChange(event) {
            const select = event.target.closest('select[data-action="status"]');
            if (!select) {
                return;
            }
            updateFeedbackStatus(select.dataset.id, select.value, select);
        }

        document.getElementById("adminTableBody")?.addEventListener("click", handleListClick);
        document.getElementById("adminTableBody")?.addEventListener("change", handleListChange);
        document.getElementById("adminCardList")?.addEventListener("click", handleListClick);
        document.getElementById("adminCardList")?.addEventListener("change", handleListChange);

        document.getElementById("detailCloseButton")?.addEventListener("click", closeDetailModal);
        document.getElementById("detailDoneButton")?.addEventListener("click", closeDetailModal);
        document.getElementById("detailSaveStatusButton")?.addEventListener("click", async () => {
            if (!activeFeedbackId) {
                return;
            }
            const btn = document.getElementById("detailSaveStatusButton");
            const nextStatus = document.getElementById("detailStatusSelect").value;
            btn.disabled = true;
            btn.textContent = "Updating...";
            await updateFeedbackStatus(activeFeedbackId, nextStatus);
            btn.disabled = false;
            btn.textContent = "Update Status";
        });
        document.getElementById("detailDeleteButton")?.addEventListener("click", () => {
            if (activeFeedbackId) {
                openDeleteModal(activeFeedbackId);
            }
        });

        document.getElementById("deleteCancelButton")?.addEventListener("click", closeDeleteModal);
        document.getElementById("deleteCancelIconButton")?.addEventListener("click", closeDeleteModal);
        document.getElementById("confirmDeleteButton")?.addEventListener("click", confirmDeleteFeedback);

        document.getElementById("adminDetailModal")?.addEventListener("click", event => {
            if (event.target === event.currentTarget) {
                closeDetailModal();
            }
        });
        document.getElementById("adminDeleteModal")?.addEventListener("click", event => {
            if (event.target === event.currentTarget) {
                closeDeleteModal();
            }
        });

        document.addEventListener("keydown", event => {
            if (event.key !== "Escape") {
                return;
            }
            const deleteModal = document.getElementById("adminDeleteModal");
            if (deleteModal && !deleteModal.hidden) {
                closeDeleteModal();
                return;
            }
            const detailModal = document.getElementById("adminDetailModal");
            if (detailModal && !detailModal.hidden) {
                closeDetailModal();
            }
        });
    }

    async function initializeAdmin() {
        updateEnvironmentBadge();
        bindEvents();

        const token = getStoredToken();
        if (!token) {
            showLoginView("");
            return;
        }

        try {
            await apiRequest("/api/admin/verify");
            showDashboardView();
            await loadDashboardData();
        } catch (error) {
            setStoredToken("");
            showLoginView("");
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initializeAdmin);
    } else {
        initializeAdmin();
    }
})();
