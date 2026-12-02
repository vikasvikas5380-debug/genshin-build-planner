(() => {
    "use strict";

    const FEEDBACK_CATEGORIES = [
        "Feature Request",
        "Bug Report",
        "UI / Design Improvement",
        "Character Data Correction",
        "Material Calculation Issue",
        "General Suggestion"
    ];

    const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    let selectedRating = null;
    let isSubmitting = false;
    let closeTimerId = null;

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

    function createFeedbackUI() {
        if (document.getElementById("feedbackTriggerButton")) {
            return;
        }

        const trigger = document.createElement("button");
        trigger.id = "feedbackTriggerButton";
        trigger.className = "feedback-fab";
        trigger.type = "button";
        trigger.setAttribute("aria-haspopup", "dialog");
        trigger.setAttribute("aria-controls", "feedbackModal");
        trigger.setAttribute("aria-label", "Open feedback form");
        trigger.innerHTML = `
            <span class="feedback-fab-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                    <path d="M8 9h8"></path>
                    <path d="M8 13h5"></path>
                </svg>
            </span>
            <span class="feedback-fab-label">Feedback</span>
        `;

        const modal = document.createElement("div");
        modal.id = "feedbackModal";
        modal.className = "feedback-modal-backdrop";
        modal.setAttribute("role", "dialog");
        modal.setAttribute("aria-modal", "true");
        modal.setAttribute("aria-labelledby", "feedbackModalTitle");
        modal.setAttribute("aria-hidden", "true");
        modal.hidden = true;

        const categoryOptions = FEEDBACK_CATEGORIES.map(
            category => `<option value="${category}">${category}</option>`
        ).join("");

        const starButtons = [1, 2, 3, 4, 5].map(value => `
            <button
                type="button"
                class="feedback-star-btn"
                data-rating="${value}"
                aria-label="Rate ${value} out of 5 stars"
                aria-pressed="false"
            >
                <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
                    <path d="M12 2.5l2.93 5.94 6.56.95-4.74 4.62 1.12 6.53L12 17.45l-5.87 3.09 1.12-6.53L2.51 9.39l6.56-.95L12 2.5z"/>
                </svg>
            </button>
        `).join("");

        modal.innerHTML = `
            <div class="feedback-modal-dialog" role="document">
                <div class="feedback-modal-header">
                    <div>
                        <p class="feedback-modal-kicker">PALAIS MERMONIA ARCHIVE</p>
                        <h2 id="feedbackModalTitle" class="feedback-modal-title">Share Your Feedback</h2>
                        <p class="feedback-modal-subtitle">Help us make your Teyvat journey better.</p>
                    </div>
                    <button
                        id="feedbackCloseButton"
                        class="feedback-close-btn"
                        type="button"
                        aria-label="Close feedback modal"
                    >
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
                            <path d="M18 6L6 18"></path>
                            <path d="M6 6l12 12"></path>
                        </svg>
                    </button>
                </div>

                <form id="feedbackForm" class="feedback-form" novalidate>
                    <div id="feedbackFormAlert" class="feedback-alert" role="alert" aria-live="polite" hidden></div>

                    <div class="feedback-field-row">
                        <label class="feedback-field" for="feedbackName">
                            <span>Name <small>(Optional)</small></span>
                            <input
                                id="feedbackName"
                                name="name"
                                type="text"
                                maxlength="80"
                                autocomplete="name"
                                placeholder="Traveler"
                            >
                        </label>

                        <label class="feedback-field" for="feedbackCategory">
                            <span>Feedback Category <em aria-hidden="true">*</em></span>
                            <select id="feedbackCategory" name="category" required>
                                ${categoryOptions}
                            </select>
                        </label>
                    </div>

                    <div class="feedback-field">
                        <div class="feedback-rating-label-row">
                            <span>Rating <small>(Optional)</small></span>
                            <span id="feedbackRatingText" class="feedback-rating-value">Not rated</span>
                        </div>
                        <div id="feedbackRatingGroup" class="feedback-stars" role="group" aria-label="Star rating from 1 to 5">
                            ${starButtons}
                        </div>
                    </div>

                    <label class="feedback-field" for="feedbackSubject">
                        <span>Subject <em aria-hidden="true">*</em></span>
                        <input
                            id="feedbackSubject"
                            name="subject"
                            type="text"
                            maxlength="120"
                            required
                            placeholder="Brief summary of your feedback"
                        >
                    </label>

                    <label class="feedback-field" for="feedbackDescription">
                        <span>Description <em aria-hidden="true">*</em></span>
                        <textarea
                            id="feedbackDescription"
                            name="description"
                            rows="4"
                            maxlength="2000"
                            required
                            placeholder="Tell us what you think could be improved..."
                        ></textarea>
                    </label>

                    <label class="feedback-field" for="feedbackEmail">
                        <span>Email <small>(Optional)</small></span>
                        <input
                            id="feedbackEmail"
                            name="email"
                            type="email"
                            maxlength="160"
                            autocomplete="email"
                            placeholder="you@example.com"
                        >
                    </label>

                    <div class="feedback-actions">
                        <button
                            id="feedbackCancelButton"
                            class="secondary-button feedback-cancel-btn"
                            type="button"
                        >
                            Cancel
                        </button>
                        <button
                            id="feedbackSubmitButton"
                            class="primary-button feedback-submit-btn"
                            type="submit"
                        >
                            <span class="feedback-submit-spinner" aria-hidden="true"></span>
                            <span class="feedback-submit-text">Submit Feedback</span>
                        </button>
                    </div>
                </form>

                <div id="feedbackSuccessView" class="feedback-success-view" hidden>
                    <div class="feedback-success-badge" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M20 6L9 17l-5-5"></path>
                        </svg>
                    </div>
                    <h3>Thank you for helping us improve!</h3>
                    <p>Your feedback has been received. We appreciate your contribution to the Genshin Build Planner.</p>
                    <div class="feedback-success-actions">
                        <button
                            id="feedbackAnotherButton"
                            class="secondary-button"
                            type="button"
                        >
                            Submit Another
                        </button>
                        <button
                            id="feedbackDoneButton"
                            class="primary-button"
                            type="button"
                        >
                            Close
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(trigger);
        document.body.appendChild(modal);

        bindFeedbackEvents();
    }

    function updateStarDisplay(previewRating = null) {
        const group = document.getElementById("feedbackRatingGroup");
        const ratingText = document.getElementById("feedbackRatingText");

        if (!group || !ratingText) {
            return;
        }

        const activeValue = previewRating !== null ? previewRating : selectedRating;

        group.querySelectorAll(".feedback-star-btn").forEach(button => {
            const value = Number(button.dataset.rating);
            const isActive = activeValue !== null && value <= activeValue;
            const isSelected = selectedRating !== null && value === selectedRating;

            button.classList.toggle("is-active", isActive);
            button.classList.toggle("is-preview", previewRating !== null && value <= previewRating);
            button.setAttribute("aria-pressed", String(isSelected));
        });

        ratingText.textContent = selectedRating
            ? `${selectedRating} / 5 stars`
            : "Not rated";
    }

    function showFormAlert(message) {
        const alertBox = document.getElementById("feedbackFormAlert");
        if (!alertBox) {
            return;
        }

        alertBox.textContent = message;
        alertBox.hidden = false;
    }

    function clearFormAlert() {
        const alertBox = document.getElementById("feedbackFormAlert");
        if (!alertBox) {
            return;
        }

        alertBox.textContent = "";
        alertBox.hidden = true;
    }

    function setSubmittingState(submitting) {
        isSubmitting = submitting;

        const submitButton = document.getElementById("feedbackSubmitButton");
        const cancelButton = document.getElementById("feedbackCancelButton");
        const closeButton = document.getElementById("feedbackCloseButton");
        const submitText = submitButton?.querySelector(".feedback-submit-text");

        if (submitButton) {
            submitButton.disabled = submitting;
            submitButton.classList.toggle("is-loading", submitting);
        }
        if (cancelButton) {
            cancelButton.disabled = submitting;
        }
        if (closeButton) {
            closeButton.disabled = submitting;
        }
        if (submitText) {
            submitText.textContent = submitting ? "Submitting..." : "Submit Feedback";
        }
    }

    function resetFeedbackForm() {
        const form = document.getElementById("feedbackForm");
        const successView = document.getElementById("feedbackSuccessView");

        if (form) {
            form.reset();
            form.hidden = false;
        }
        if (successView) {
            successView.hidden = true;
        }

        selectedRating = null;
        updateStarDisplay();
        clearFormAlert();
        setSubmittingState(false);
    }

    function showSuccessView() {
        const form = document.getElementById("feedbackForm");
        const successView = document.getElementById("feedbackSuccessView");

        if (form) {
            form.reset();
            form.hidden = true;
        }
        if (successView) {
            successView.hidden = false;
        }

        selectedRating = null;
        updateStarDisplay();
        clearFormAlert();
        document.getElementById("feedbackDoneButton")?.focus();
    }

    function openModal() {
        const modal = document.getElementById("feedbackModal");
        if (!modal) {
            return;
        }

        if (closeTimerId) {
            window.clearTimeout(closeTimerId);
            closeTimerId = null;
        }

        const successView = document.getElementById("feedbackSuccessView");
        if (successView && !successView.hidden) {
            resetFeedbackForm();
        }

        modal.hidden = false;
        modal.setAttribute("aria-hidden", "false");
        document.body.classList.add("feedback-modal-open");

        window.requestAnimationFrame(() => {
            modal.classList.add("is-open");
            document.getElementById("feedbackSubject")?.focus();
        });
    }

    function closeModal() {
        if (isSubmitting) {
            return;
        }

        const modal = document.getElementById("feedbackModal");
        const trigger = document.getElementById("feedbackTriggerButton");
        if (!modal || modal.hidden) {
            return;
        }

        modal.classList.remove("is-open");
        modal.setAttribute("aria-hidden", "true");
        document.body.classList.remove("feedback-modal-open");

        closeTimerId = window.setTimeout(() => {
            modal.hidden = true;
            closeTimerId = null;
            trigger?.focus();
        }, 200);
    }

    function validateFormInputs() {
        const name = String(document.getElementById("feedbackName")?.value || "").trim();
        const category = String(document.getElementById("feedbackCategory")?.value || "").trim();
        const subject = String(document.getElementById("feedbackSubject")?.value || "").trim();
        const description = String(document.getElementById("feedbackDescription")?.value || "").trim();
        const email = String(document.getElementById("feedbackEmail")?.value || "").trim();

        if (!FEEDBACK_CATEGORIES.includes(category)) {
            document.getElementById("feedbackCategory")?.focus();
            return { valid: false, message: "Please select a feedback category." };
        }

        if (name.length > 80) {
            document.getElementById("feedbackName")?.focus();
            return { valid: false, message: "Name must be 80 characters or fewer." };
        }

        if (!subject) {
            document.getElementById("feedbackSubject")?.focus();
            return { valid: false, message: "Please enter a subject for your feedback." };
        }

        if (subject.length > 120) {
            document.getElementById("feedbackSubject")?.focus();
            return { valid: false, message: "Subject must be 120 characters or fewer." };
        }

        if (!description) {
            document.getElementById("feedbackDescription")?.focus();
            return { valid: false, message: "Please enter a description of your feedback." };
        }

        if (description.length > 2000) {
            document.getElementById("feedbackDescription")?.focus();
            return { valid: false, message: "Description must be 2000 characters or fewer." };
        }

        if (email && (email.length > 160 || !EMAIL_REGEX.test(email))) {
            document.getElementById("feedbackEmail")?.focus();
            return { valid: false, message: "Please enter a valid email address or leave Email blank." };
        }

        return {
            valid: true,
            payload: {
                name,
                category,
                rating: selectedRating,
                subject,
                description,
                email
            }
        };
    }

    async function handleFormSubmit(event) {
        event.preventDefault();

        if (isSubmitting) {
            return;
        }

        clearFormAlert();

        const validation = validateFormInputs();
        if (!validation.valid) {
            showFormAlert(validation.message);
            return;
        }

        const apiBaseUrl = getApiBaseUrl();
        if (!apiBaseUrl) {
            showFormAlert(
                "Feedback submission is not configured for production yet. Set PRODUCTION_API_BASE_URL in config.js after deploying the backend."
            );
            return;
        }

        setSubmittingState(true);

        try {
            const response = await fetch(`${apiBaseUrl}/api/feedback`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(validation.payload)
            });

            let data = null;
            try {
                data = await response.json();
            } catch (parseError) {
                data = null;
            }

            if (!response.ok || !data?.success) {
                const errorMessage =
                    data?.message ||
                    `Unable to submit feedback (status ${response.status}). Please try again.`;
                throw new Error(errorMessage);
            }

            showSuccessView();
        } catch (error) {
            const message =
                error?.message && error.message !== "Failed to fetch"
                    ? error.message
                    : "Could not reach the feedback server. Make sure the backend is running and try again.";
            showFormAlert(message);
        } finally {
            setSubmittingState(false);
        }
    }

    function bindFeedbackEvents() {
        const trigger = document.getElementById("feedbackTriggerButton");
        const modal = document.getElementById("feedbackModal");
        const closeButton = document.getElementById("feedbackCloseButton");
        const cancelButton = document.getElementById("feedbackCancelButton");
        const doneButton = document.getElementById("feedbackDoneButton");
        const anotherButton = document.getElementById("feedbackAnotherButton");
        const form = document.getElementById("feedbackForm");
        const ratingGroup = document.getElementById("feedbackRatingGroup");

        trigger?.addEventListener("click", openModal);
        closeButton?.addEventListener("click", closeModal);
        cancelButton?.addEventListener("click", closeModal);
        doneButton?.addEventListener("click", closeModal);
        anotherButton?.addEventListener("click", () => {
            resetFeedbackForm();
            document.getElementById("feedbackSubject")?.focus();
        });

        modal?.addEventListener("click", event => {
            if (event.target === modal) {
                closeModal();
            }
        });

        document.addEventListener("keydown", event => {
            if (event.key === "Escape" && modal && !modal.hidden) {
                closeModal();
            }
        });

        ratingGroup?.addEventListener("click", event => {
            const star = event.target.closest(".feedback-star-btn");
            if (!star) {
                return;
            }
            const clickedValue = Number(star.dataset.rating);
            selectedRating = selectedRating === clickedValue ? null : clickedValue;
            updateStarDisplay();
        });

        ratingGroup?.addEventListener("mouseover", event => {
            const star = event.target.closest(".feedback-star-btn");
            if (!star) {
                return;
            }
            updateStarDisplay(Number(star.dataset.rating));
        });

        ratingGroup?.addEventListener("mouseleave", () => {
            updateStarDisplay(null);
        });

        form?.addEventListener("submit", handleFormSubmit);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", createFeedbackUI);
    } else {
        createFeedbackUI();
    }
})();
