
const API_URL = `${window.TASKFLOW_API_URL}/api/tasks`;
const TOKEN_KEY = "taskflowToken";
const PAGE_LIMIT = 5;

let currentPage = 1;
let totalPages = 1;
let calendarDate = new Date();
let calendarTasks = [];
let isLoading = false;
let isCreating = false;
let isUpdating = false;
let searchTimeout;
let toastContainer;
let sortSelect;
let currentSort = "newest";

// ------------------------------
// DOM ELEMENTS
// ------------------------------

const $ = (id) => document.getElementById(id);

const taskContainer = $("taskContainer");
const taskForm = $("taskForm");
const editTaskForm = $("editTaskForm");

const createModal = $("createModal");
const editModal = $("editModal");

const createTaskBtn = $("createTaskBtn");
const closeCreateModal = $("closeCreateModal");
const cancelCreate = $("cancelCreate");

const searchInput = $("searchInput");
const statusFilter = $("statusFilter");
const priorityFilter = $("priorityFilter");
const categoryFilter = $("categoryFilter");

// ------------------------------
// AUTHENTICATION
// ------------------------------

function redirectToLogin() {
    if (window.location.pathname.endsWith("/login.html")) return;
    window.location.href = "./login.html";
}

function getAuthToken() {
    return localStorage.getItem(TOKEN_KEY);
}

// ------------------------------
// NOTIFICATION CENTER
// ------------------------------

let notificationTasks = [];
let notifications = [];

function getCurrentNotificationUserId() {
    try {
        const user = JSON.parse(localStorage.getItem("taskflowUser") || "{}");
        return user._id || user.id || user.userId || "guest";
    } catch (error) {
        console.error("Error reading current user:", error);
        return "guest";
    }
}

const NOTIFICATION_STORAGE_KEY =
    `taskflowNotifications_${getCurrentNotificationUserId()}`;

function getSavedNotifications() {
    try {
        const saved = localStorage.getItem(NOTIFICATION_STORAGE_KEY);
        return saved ? JSON.parse(saved) : [];
    } catch (error) {
        console.error("Unable to read notifications:", error);
        return [];
    }
}

function saveNotifications() {
    localStorage.setItem(
        NOTIFICATION_STORAGE_KEY,
        JSON.stringify(notifications)
    );
}

function getNotificationDate(dateValue) {
    if (!dateValue) return null;

    const value = String(dateValue);
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);

    if (match) {
        const [, year, month, day] = match;
        return new Date(Number(year), Number(month) - 1, Number(day));
    }

    const date = new Date(dateValue);

    if (Number.isNaN(date.getTime())) return null;

    return new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate()
    );
}

function generateNotifications(tasks) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const generated = [];

    tasks.forEach((task) => {
        if (task.completed) return;

        const dueDate = getNotificationDate(task.dueDate);
        if (!dueDate) return;

        const difference = Math.round(
            (dueDate - today) / (1000 * 60 * 60 * 24)
        );

        if (difference < 0) {
            generated.push({
                id: `overdue-${task._id}`,
                taskId: task._id,
                type: "danger",
                icon: "!",
                title: "Overdue task",
                message: `"${task.title}" is overdue.`,
                date: task.dueDate
            });
        } else if (difference <= 3) {
            generated.push({
                id: `upcoming-${task._id}`,
                taskId: task._id,
                type: "warning",
                icon: "◷",
                title: "Upcoming deadline",
                message: `"${task.title}" is due ${
                    difference === 0
                        ? "today"
                        : difference === 1
                            ? "tomorrow"
                            : `in ${difference} days`
                }.`,
                date: task.dueDate
            });
        }
    });

    const previous = getSavedNotifications();

    notifications = generated.map((notification) => {
        const oldNotification = previous.find(
            (item) => item.id === notification.id
        );

        return {
            ...notification,
            read: oldNotification ? oldNotification.read : false
        };
    });

    saveNotifications();
    renderNotifications();
}

function formatNotificationDate(dateValue) {
    if (!dateValue) return "No deadline";
    return formatDate(dateValue);
}

function renderNotifications() {
    const list = $("notificationList");
    const badge = $("notificationBadge");
    const count = $("notificationCount");

    if (!list || !badge || !count) return;

    const unreadCount = notifications.filter(
        (notification) => !notification.read
    ).length;

    badge.textContent = unreadCount > 99 ? "99+" : unreadCount;
    badge.classList.toggle("hidden", unreadCount === 0);

    count.textContent = unreadCount === 0
        ? "No new notifications"
        : `${unreadCount} unread notification(s)`;

    if (!notifications.length) {
        list.innerHTML = `
            <div class="notification-empty">
                <span>✓</span>
                <p>You're all caught up!</p>
            </div>
        `;
        return;
    }

    list.innerHTML = notifications.map((notification) => `
        <article
            class="notification-item ${notification.read ? "" : "unread"}"
            data-notification-id="${escapeHTML(notification.id)}"
            data-task-id="${escapeHTML(notification.taskId)}"
        >
            <div class="notification-icon ${notification.type}">
                ${escapeHTML(notification.icon)}
            </div>

            <div class="notification-content">
                <h4>${escapeHTML(notification.title)}</h4>
                <p>${escapeHTML(notification.message)}</p>
                <span class="notification-time">
                    ${escapeHTML(formatNotificationDate(notification.date))}
                </span>
            </div>

            ${notification.read ? "" : '<span class="notification-dot"></span>'}
        </article>
    `).join("");
}

function markNotificationAsRead(id) {
    const notification = notifications.find(item => item.id === id);
    if (!notification) return;

    notification.read = true;
    saveNotifications();
    renderNotifications();
}

function markAllNotificationsAsRead() {
    notifications.forEach(notification => {
        notification.read = true;
    });

    saveNotifications();
    renderNotifications();
}

async function refreshNotificationTasks() {
    try {
        const data = await apiRequest(`${API_URL}?page=1&limit=100`);
        notificationTasks = data.tasks || [];
        generateNotifications(notificationTasks);
    } catch (error) {
        console.error("Notification refresh error:", error);
    }
}

function setupNotificationCenter() {
    const bell = $("notificationBell");
    const panel = $("notificationPanel");
    const markAllButton = $("markAllRead");
    const list = $("notificationList");

    if (!bell || !panel || !markAllButton || !list) return;

    bell.addEventListener("click", (event) => {
        event.stopPropagation();

        const isOpen = panel.classList.toggle("show");
        bell.setAttribute("aria-expanded", String(isOpen));
    });

    document.addEventListener("click", (event) => {
        if (!panel.contains(event.target) && !bell.contains(event.target)) {
            panel.classList.remove("show");
            bell.setAttribute("aria-expanded", "false");
        }
    });

    markAllButton.addEventListener("click", markAllNotificationsAsRead);

    list.addEventListener("click", async (event) => {
        const item = event.target.closest(".notification-item");
        if (!item) return;

        markNotificationAsRead(item.dataset.notificationId);

        panel.classList.remove("show");
        bell.setAttribute("aria-expanded", "false");

        if (item.dataset.taskId) {
            await openEditModal(item.dataset.taskId);
        }
    });
}

// ------------------------------
// TOAST NOTIFICATIONS
// ------------------------------

function createNotificationContainer() {
    toastContainer = document.createElement("div");
    toastContainer.id = "toastContainer";

    Object.assign(toastContainer.style, {
        position: "fixed",
        top: "24px",
        right: "24px",
        zIndex: "9999",
        display: "flex",
        flexDirection: "column",
        gap: "12px",
        width: "min(390px, calc(100vw - 32px))",
        pointerEvents: "none"
    });

    document.body.appendChild(toastContainer);
}

function showToast(message, type = "success") {
    if (!toastContainer) createNotificationContainer();

    const configurations = {
        success: {
            title: "Success!",
            icon: "✓",
            color: "#1eaa78",
            background: "#f0fbf6",
            border: "#c9efdf"
        },
        error: {
            title: "Error",
            icon: "!",
            color: "#e45d69",
            background: "#fff5f5",
            border: "#f8d5d8"
        },
        info: {
            title: "Information",
            icon: "i",
            color: "#478bdc",
            background: "#f2f7ff",
            border: "#d5e6fa"
        }
    };

    const config = configurations[type] || configurations.info;
    const toast = document.createElement("div");

    Object.assign(toast.style, {
        position: "relative",
        display: "flex",
        alignItems: "flex-start",
        gap: "13px",
        padding: "17px 16px 20px",
        background: config.background,
        border: `1px solid ${config.border}`,
        borderRadius: "14px",
        boxShadow: "0 10px 35px rgba(32,35,56,.13)",
        fontFamily: "'DM Sans', sans-serif",
        opacity: "0",
        transform: "translateX(35px)",
        transition: "opacity .3s ease, transform .3s ease",
        overflow: "hidden",
        pointerEvents: "auto"
    });

    const icon = document.createElement("div");
    icon.textContent = config.icon;

    Object.assign(icon.style, {
        width: "34px",
        height: "34px",
        minWidth: "34px",
        display: "grid",
        placeItems: "center",
        borderRadius: "50%",
        background: config.color,
        color: "#fff",
        fontSize: "19px",
        fontWeight: "800"
    });

    const content = document.createElement("div");
    Object.assign(content.style, { flex: "1", minWidth: "0" });

    const title = document.createElement("strong");
    title.textContent = config.title;

    Object.assign(title.style, {
        display: "block",
        color: config.color,
        fontSize: "13px",
        fontWeight: "800",
        marginBottom: "5px"
    });

    const description = document.createElement("p");
    description.textContent = message;

    Object.assign(description.style, {
        color: "#555b70",
        fontSize: "12px",
        lineHeight: "1.6",
        fontWeight: "500",
        margin: "0",
        overflowWrap: "anywhere"
    });

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.textContent = "×";
    closeButton.setAttribute("aria-label", "Close notification");

    Object.assign(closeButton.style, {
        border: "0",
        background: "transparent",
        color: "#85899e",
        fontSize: "22px",
        lineHeight: "1",
        cursor: "pointer",
        padding: "0 2px"
    });

    closeButton.addEventListener("click", () => removeToast(toast));

    const progress = document.createElement("div");

    Object.assign(progress.style, {
        position: "absolute",
        bottom: "0",
        left: "0",
        height: "3px",
        width: "100%",
        background: config.color,
        transformOrigin: "left",
        transition: "transform 4s linear"
    });

    content.append(title, description);
    toast.append(icon, content, closeButton, progress);
    toastContainer.appendChild(toast);

    requestAnimationFrame(() => {
        toast.style.opacity = "1";
        toast.style.transform = "translateX(0)";
        progress.style.transform = "scaleX(0)";
    });

    let timeout = setTimeout(() => removeToast(toast), 4000);

    toast.addEventListener("mouseenter", () => {
        clearTimeout(timeout);
        progress.style.transition = "none";
    });

    toast.addEventListener("mouseleave", () => {
        progress.style.transition = "transform 2s linear";
        progress.style.transform = "scaleX(0)";
        timeout = setTimeout(() => removeToast(toast), 2000);
    });
}

function removeToast(toast) {
    if (!toast || !toast.parentNode || toast.dataset.removing) return;

    toast.dataset.removing = "true";
    toast.style.opacity = "0";
    toast.style.transform = "translateX(35px)";

    setTimeout(() => toast.remove(), 300);
}

// ------------------------------
// FIELD VALIDATION
// ------------------------------

function showFieldError(inputId, message) {
    const input = $(inputId);
    if (!input) return;

    clearFieldError(inputId);

    input.classList.add("input-error");
    input.setAttribute("aria-invalid", "true");

    const error = document.createElement("div");
    error.className = "field-error";
    error.id = `${inputId}Error`;

    const icon = document.createElement("span");
    icon.className = "field-error-icon";
    icon.textContent = "!";

    const content = document.createElement("div");
    content.className = "field-error-content";

    const title = document.createElement("strong");
    title.textContent = "Invalid title";

    const description = document.createElement("span");
    description.textContent = message;

    content.append(title, description);
    error.append(icon, content);
    input.insertAdjacentElement("afterend", error);
}

function clearFieldError(inputId) {
    const input = $(inputId);
    if (!input) return;

    const error = $(`${inputId}Error`);

    input.classList.remove("input-error");
    input.removeAttribute("aria-invalid");

    if (error) error.remove();
}

function setupTitleValidation(inputId) {
    const input = $(inputId);
    if (!input) return;

    input.addEventListener("input", () => clearFieldError(inputId));
}

// ------------------------------
// CONFIRMATION DIALOG
// ------------------------------

function confirmDialog(message) {
    return new Promise((resolve) => {
        const overlay = document.createElement("div");

        Object.assign(overlay.style, {
            position: "fixed",
            inset: "0",
            zIndex: "10000",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
            background: "rgba(25,27,48,.50)",
            backdropFilter: "blur(4px)"
        });

        const dialog = document.createElement("div");

        Object.assign(dialog.style, {
            width: "100%",
            maxWidth: "390px",
            padding: "27px",
            borderRadius: "15px",
            background: "#fff",
            boxShadow: "0 20px 60px rgba(0,0,0,.2)",
            fontFamily: "inherit",
            textAlign: "center"
        });

        const icon = document.createElement("div");
        icon.textContent = "?";

        Object.assign(icon.style, {
            width: "48px",
            height: "48px",
            margin: "0 auto 15px",
            display: "grid",
            placeItems: "center",
            borderRadius: "50%",
            background: "#fff5e8",
            color: "#e89b42",
            fontSize: "25px",
            fontWeight: "800"
        });

        const title = document.createElement("h3");
        title.textContent = "Confirm deletion";

        Object.assign(title.style, {
            margin: "0 0 9px",
            color: "#202338",
            fontSize: "19px"
        });

        const description = document.createElement("p");
        description.textContent = message;

        Object.assign(description.style, {
            color: "#85899e",
            fontSize: "13px",
            lineHeight: "1.6",
            margin: "0 0 23px"
        });

        const actions = document.createElement("div");

        Object.assign(actions.style, {
            display: "flex",
            justifyContent: "center",
            gap: "10px"
        });

        const cancelButton = document.createElement("button");
        cancelButton.type = "button";
        cancelButton.textContent = "Cancel";

        Object.assign(cancelButton.style, {
            padding: "11px 18px",
            border: "1px solid #eceef4",
            borderRadius: "8px",
            background: "#fff",
            color: "#646980",
            cursor: "pointer",
            fontWeight: "700"
        });

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.textContent = "Delete task";

        Object.assign(deleteButton.style, {
            padding: "11px 18px",
            border: "0",
            borderRadius: "8px",
            background: "#e45d69",
            color: "#fff",
            cursor: "pointer",
            fontWeight: "700"
        });

        function closeDialog(result) {
            document.removeEventListener("keydown", escapeHandler);
            overlay.remove();
            resolve(result);
        }

        function escapeHandler(event) {
            if (event.key === "Escape") closeDialog(false);
        }

        cancelButton.addEventListener("click", () => closeDialog(false));
        deleteButton.addEventListener("click", () => closeDialog(true));

        overlay.addEventListener("click", (event) => {
            if (event.target === overlay) closeDialog(false);
        });

        document.addEventListener("keydown", escapeHandler);

        actions.append(cancelButton, deleteButton);
        dialog.append(icon, title, description, actions);
        overlay.appendChild(dialog);
        document.body.appendChild(overlay);

        deleteButton.focus();
    });
}

// ------------------------------
// HELPERS
// ------------------------------

function escapeHTML(value = "") {
    return String(value).replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[character];
    });
}

function formatDate(dateValue) {
    if (!dateValue) return "";

    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function getDateInputValue(dateValue) {
    if (!dateValue) return "";

    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return "";

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function showModal(modal) {
    if (!modal) return;

    modal.classList.add("show");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");

    const firstInput = modal.querySelector(
        'input:not([type="hidden"]), textarea, select'
    );

    if (firstInput) setTimeout(() => firstInput.focus(), 100);
}

function hideModal(modal) {
    if (!modal) return;

    modal.classList.remove("show");
    modal.setAttribute("aria-hidden", "true");

    if (
        !createModal.classList.contains("show") &&
        !editModal.classList.contains("show")
    ) {
        document.body.classList.remove("modal-open");
    }
}

function getPriorityClass(priority) {
    return `priority-${String(priority || "Medium").toLowerCase()}`;
}

// ------------------------------
// TASK VALIDATION
// ------------------------------

function validateTask(task) {
    if (!task.title) return "Please enter a task title.";
    if (task.title.length < 3) return "The title must contain at least 3 characters.";
    if (task.title.length > 100) return "The title cannot exceed 100 characters.";
    if (task.description.length > 500) return "The description cannot exceed 500 characters.";

    if (!["Low", "Medium", "High"].includes(task.priority)) {
        return "Please select a valid priority.";
    }

    if (!["Work", "Personal", "Study", "Other"].includes(task.category)) {
        return "Please select a valid category.";
    }

    return null;
}

function getTaskFormData(prefix = "") {
    const titleId = prefix ? `${prefix}Title` : "title";
    const descriptionId = prefix ? `${prefix}Description` : "description";
    const priorityId = prefix ? `${prefix}Priority` : "priority";
    const categoryId = prefix ? `${prefix}Category` : "category";
    const dueDateId = prefix ? `${prefix}DueDate` : "dueDate";

    return {
        title: $(titleId).value.trim(),
        description: $(descriptionId).value.trim(),
        priority: $(priorityId).value,
        category: $(categoryId).value,
        dueDate: $(dueDateId).value || null
    };
}

// ------------------------------
// API REQUEST WITH JWT
// ------------------------------

async function apiRequest(url, options = {}) {
    const token = getAuthToken();

    if (!token) {
        redirectToLogin();
        throw new Error("Please log in to continue.");
    }

    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {}),
            Authorization: `Bearer ${token}`
        }
    });

    let data;

    try {
        data = await response.json();
    } catch {
        data = {};
    }

    if (response.status === 401) {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem("taskflowUser");
        redirectToLogin();

        throw new Error("Your session has expired. Please log in again.");
    }

    if (!response.ok) {
        const details = Array.isArray(data.errors)
            ? data.errors.join(" ")
            : "";

        throw new Error(
            details || data.message || `Request failed (${response.status})`
        );
    }

    return data;
}

// ------------------------------
// PRODUCTIVITY PROGRESS
// ------------------------------

function renderDashboardProgress(tasks, totalTasks = tasks.length) {
    const total = Number(totalTasks) || 0;
    const completed = tasks.filter(task => task.completed).length;

    const pending = Math.max(0, total - completed);

    const percentage = total > 0
        ? Math.min(100, Math.round((completed / total) * 100))
        : 0;

    const progressBar = $("progressBar");
    const progressFill = $("progressFill");
    const progressPercentage = $("progressPercentage");
    const progressCompleted = $("progressCompleted");
    const progressRemaining = $("progressRemaining");

    if (progressFill) {
        progressFill.style.width = `${percentage}%`;
    }

    if (progressPercentage) {
        progressPercentage.textContent = `${percentage}%`;
    }

    if (progressBar) {
        progressBar.setAttribute("aria-valuenow", String(percentage));
        progressBar.setAttribute(
            "aria-valuetext",
            `${percentage}% completed`
        );
    }

    if (progressCompleted) {
        progressCompleted.textContent =
            `${completed} ${completed === 1 ? "task" : "tasks"} completed`;
    }

    if (progressRemaining) {
        progressRemaining.textContent =
            `${pending} ${pending === 1 ? "task" : "tasks"} remaining`;
    }
}

// ------------------------------
// HIGH PRIORITY TASKS
// SAME DESIGN AS NORMAL TASK LIST
// ------------------------------

function renderPriorityTasks(tasks) {
    const container = $("priorityTaskContainer");
    if (!container) return;

    const priorityTasks = tasks
        .filter(task => !task.completed && task.priority === "High")
        .sort((a, b) => {
            const dateA = a.dueDate
                ? new Date(a.dueDate).getTime()
                : Number.MAX_SAFE_INTEGER;

            const dateB = b.dueDate
                ? new Date(b.dueDate).getTime()
                : Number.MAX_SAFE_INTEGER;

            return dateA - dateB;
        })
        .slice(0, 5);

    if (!priorityTasks.length) {
        container.innerHTML = `
            <div class="empty-message">
                <div style="font-size:28px;margin-bottom:8px;">✓</div>
                <strong>No priority tasks yet</strong>
                <p style="margin:7px 0 0;">
                    High-priority tasks will appear here.
                </p>
            </div>
        `;
        return;
    }

    container.innerHTML = priorityTasks.map(task => {
        const dueDate = task.dueDate
            ? `<span class="due-date">◷ ${escapeHTML(formatDate(task.dueDate))}</span>`
            : "";

        const description = task.description
            ? `<p class="task-description">${escapeHTML(task.description)}</p>`
            : "";

        return `
            <article class="task-card">

                <input
                    class="task-check"
                    type="checkbox"
                    onchange="toggleTask('${task._id}', this.checked)"
                    aria-label="Mark task as completed"
                >

                <div class="task-main">

                    <h3 class="task-title">
                        ${escapeHTML(task.title)}
                    </h3>

                    ${description}

                    <div class="task-meta">

                        <span class="pill ${getPriorityClass(task.priority)}">
                            ${escapeHTML(task.priority || "High")}
                        </span>

                        <span class="pill category-pill">
                            ${escapeHTML(task.category || "Other")}
                        </span>

                        <span class="pill"
                            style="background:#f1f2f6;color:#747990;">
                            Pending
                        </span>

                        ${dueDate}

                    </div>
                </div>

                <div class="task-actions">

                    <button
                        type="button"
                        class="small-btn"
                        onclick="openEditModal('${task._id}')"
                    >
                        Edit
                    </button>

                    <button
                        type="button"
                        class="small-btn delete"
                        onclick="deleteTask('${task._id}')"
                    >
                        Delete
                    </button>

                </div>

            </article>
        `;
    }).join("");
}

// The priority section uses the same inline actions
// as the normal task list. No additional listeners are needed.
function setupPriorityTaskActions() {
    // Actions are handled by toggleTask, openEditModal and deleteTask.
}

// ------------------------------
// STATISTICS
// ------------------------------


async function loadStatistics() {
    try {
        // Get the first page to know how many pages exist
        const firstPage = await apiRequest(
            `${API_URL}?page=1&limit=100`
        );

        let allTasks = [...(firstPage.tasks || [])];
        const pages = firstPage.totalPages || 1;

        // Load the remaining pages
        for (let page = 2; page <= pages; page++) {
            const data = await apiRequest(
                `${API_URL}?page=${page}&limit=100`
            );

            allTasks.push(...(data.tasks || []));
        }

        // Calculate statistics using ALL tasks
        const total = firstPage.totalTasks ?? allTasks.length;
        const completed = allTasks.filter(task => task.completed).length;
        const pending = total - completed;

        const rate = total > 0
            ? Math.round((completed / total) * 100)
            : 0;

        $("totalTasks").textContent = total;
        $("completedTasks").textContent = completed;
        $("pendingTasks").textContent = pending;
        $("completionRate").textContent = `${rate}%`;

        // Update progress section
        renderDashboardProgress(allTasks, total);

        // Keep priority tasks synchronized
        renderPriorityTasks(allTasks);

    } catch (error) {
        console.error("Statistics error:", error);
    }
}


// ------------------------------
// SORT CONTROL
// ------------------------------

function createSortControl() {
    if (!taskContainer || !taskContainer.parentNode) return;

    const wrapper = document.createElement("div");
    wrapper.id = "sortWrapper";

    Object.assign(wrapper.style, {
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-end",
        gap: "10px",
        margin: "0 0 18px",
        flexWrap: "wrap"
    });

    const label = document.createElement("label");
    label.textContent = "Sort by:";
    label.htmlFor = "sortSelect";

    Object.assign(label.style, {
        fontSize: "13px",
        fontWeight: "600",
        color: "#646980"
    });

    sortSelect = document.createElement("select");
    sortSelect.id = "sortSelect";

    const options = [
        { value: "newest", text: "Newest first" },
        { value: "oldest", text: "Oldest first" },
        { value: "dueDateNearest", text: "Due date: Nearest first" },
        { value: "dueDateFarthest", text: "Due date: Farthest first" },
        { value: "dueDate", text: "Due date" },
        { value: "priority", text: "Priority" },
        { value: "alphabetical", text: "Alphabetical (A-Z)" }
    ];

    options.forEach(option => {
        const element = document.createElement("option");
        element.value = option.value;
        element.textContent = option.text;
        sortSelect.appendChild(element);
    });

    Object.assign(sortSelect.style, {
        padding: "10px 14px",
        border: "1px solid #e4e6ed",
        borderRadius: "8px",
        background: "#fff",
        color: "#33384d",
        fontSize: "13px",
        fontWeight: "600",
        cursor: "pointer",
        minWidth: "210px"
    });

    sortSelect.value = currentSort;

    sortSelect.addEventListener("change", () => {
        currentSort = sortSelect.value;
        currentPage = 1;
        getTasks();
    });

    wrapper.append(label, sortSelect);
    taskContainer.parentNode.insertBefore(wrapper, taskContainer);
}

// ------------------------------
// GET TASKS
// ------------------------------

async function getTasks() {
    if (isLoading) return;

    isLoading = true;

    taskContainer.innerHTML =
        '<p class="loading-message">Loading tasks...</p>';

    const params = new URLSearchParams({
        page: currentPage,
        limit: PAGE_LIMIT,
        sort: currentSort
    });

    const search = searchInput.value.trim();
    const status = statusFilter.value;
    const priority = priorityFilter.value;
    const category = categoryFilter.value;

    if (search) params.append("search", search);
    if (status !== "all") params.append("status", status);
    if (priority !== "all") params.append("priority", priority);
    if (category !== "all") params.append("category", category);

    try {
        const data = await apiRequest(`${API_URL}?${params}`);

        const tasks = data.tasks || [];
        totalPages = data.totalPages || 1;

        if (currentPage > totalPages) {
            currentPage = totalPages;
            isLoading = false;
            return getTasks();
        }

        renderTasks(tasks);

        $("pageInfo").textContent = `Page ${currentPage} of ${totalPages}`;
        $("previousBtn").disabled = currentPage <= 1;
        $("nextBtn").disabled = currentPage >= totalPages;
    } catch (error) {
        console.error("Get tasks error:", error);

        taskContainer.innerHTML = `
            <p class="empty-message">
                Unable to load tasks.
                <br><br>${escapeHTML(error.message)}
            </p>
        `;
    } finally {
        isLoading = false;
    }

    await loadStatistics();
}

// ------------------------------
// RENDER TASKS
// ------------------------------

function renderTasks(tasks) {
    if (!tasks.length) {
        taskContainer.innerHTML = `
            <div class="empty-message">
                <div style="font-size:28px;margin-bottom:8px;">✓</div>
                <strong>No tasks found</strong>
                <p style="margin:7px 0 0;">Create a task or change your filters.</p>
            </div>
        `;
        return;
    }

    taskContainer.innerHTML = tasks.map(task => {
        const completedClass = task.completed ? "is-completed" : "";

        const dueDate = task.dueDate
            ? `<span class="due-date">◷ ${escapeHTML(formatDate(task.dueDate))}</span>`
            : "";

        const description = task.description
            ? `<p class="task-description">${escapeHTML(task.description)}</p>`
            : "";

        return `
            <article class="task-card ${completedClass}">
                <input
                    class="task-check"
                    type="checkbox"
                    ${task.completed ? "checked" : ""}
                    onchange="toggleTask('${task._id}', this.checked)"
                    aria-label="Mark task as completed"
                >

                <div class="task-main">
                    <h3 class="task-title">${escapeHTML(task.title)}</h3>
                    ${description}

                    <div class="task-meta">
                        <span class="pill ${getPriorityClass(task.priority)}">
                            ${escapeHTML(task.priority || "Medium")}
                        </span>

                        <span class="pill category-pill">
                            ${escapeHTML(task.category || "Other")}
                        </span>

                        ${
                            task.completed
                                ? '<span class="pill status-pill">Completed</span>'
                                : '<span class="pill" style="background:#f1f2f6;color:#747990;">Pending</span>'
                        }

                        ${dueDate}
                    </div>
                </div>

                <div class="task-actions">
                    <button
                        class="small-btn"
                        onclick="openEditModal('${task._id}')"
                    >Edit</button>

                    <button
                        class="small-btn delete"
                        onclick="deleteTask('${task._id}')"
                    >Delete</button>
                </div>
            </article>
        `;
    }).join("");
}

// ------------------------------
// CREATE TASK
// ------------------------------

createTaskBtn.addEventListener("click", () => {
    taskForm.reset();
    clearFieldError("title");

    $("priority").value = "Medium";
    $("category").value = "Other";

    showModal(createModal);
});

closeCreateModal.addEventListener("click", () => hideModal(createModal));
cancelCreate.addEventListener("click", () => hideModal(createModal));

createModal.addEventListener("click", event => {
    if (event.target === createModal) hideModal(createModal);
});

taskForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (isCreating) return;

    const task = getTaskFormData();
    const validationError = validateTask(task);

    clearFieldError("title");

    if (validationError) {
        if (validationError.includes("at least 3 characters")) {
            showFieldError("title", "Please enter at least 3 characters.");
        } else if (validationError.includes("title")) {
            showFieldError("title", validationError);
        } else {
            showToast(validationError, "error");
        }

        return;
    }

    const saveButton = $("saveTaskBtn");

    isCreating = true;
    saveButton.disabled = true;
    saveButton.textContent = "Saving...";

    try {
        await apiRequest(API_URL, {
            method: "POST",
            body: JSON.stringify(task)
        });

        taskForm.reset();
        clearFieldError("title");
        hideModal(createModal);
        currentPage = 1;

        await getTasks();
        await loadCalendar();
        await refreshNotificationTasks();

        showToast("Task created successfully!");
    } catch (error) {
        console.error("Create task error:", error);
        showToast(error.message, "error");
    } finally {
        isCreating = false;
        saveButton.disabled = false;
        saveButton.textContent = "Save Task";
    }
});

// ------------------------------
// EDIT TASK
// ------------------------------

async function openEditModal(id) {
    try {
        const data = await apiRequest(`${API_URL}/${id}`);
        const task = data.task || data;

        clearFieldError("editTitle");

        $("editTaskId").value = task._id;
        $("editTitle").value = task.title || "";
        $("editDescription").value = task.description || "";
        $("editPriority").value = task.priority || "Medium";
        $("editCategory").value = task.category || "Other";
        $("editDueDate").value = getDateInputValue(task.dueDate);

        showModal(editModal);
    } catch (error) {
        console.error("Open edit error:", error);
        showToast(error.message, "error");
    }
}

$("closeModal").addEventListener("click", () => hideModal(editModal));
$("cancelEdit").addEventListener("click", () => hideModal(editModal));

editModal.addEventListener("click", event => {
    if (event.target === editModal) hideModal(editModal);
});

editTaskForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (isUpdating) return;

    const id = $("editTaskId").value;
    const updatedTask = getTaskFormData("edit");
    const validationError = validateTask(updatedTask);

    clearFieldError("editTitle");

    if (validationError) {
        if (validationError.includes("at least 3 characters")) {
            showFieldError("editTitle", "Please enter at least 3 characters.");
        } else if (validationError.includes("title")) {
            showFieldError("editTitle", validationError);
        } else {
            showToast(validationError, "error");
        }

        return;
    }

    const saveButton = editTaskForm.querySelector('button[type="submit"]');

    isUpdating = true;

    if (saveButton) {
        saveButton.disabled = true;
        saveButton.textContent = "Saving...";
    }

    try {
        await apiRequest(`${API_URL}/${id}`, {
            method: "PUT",
            body: JSON.stringify(updatedTask)
        });

        hideModal(editModal);

        await getTasks();
        await loadCalendar();
        await refreshNotificationTasks();

        showToast("Task updated successfully!");
    } catch (error) {
        console.error("Update task error:", error);
        showToast(error.message, "error");
    } finally {
        isUpdating = false;

        if (saveButton) {
            saveButton.disabled = false;
            saveButton.textContent = "Save Changes";
        }
    }
});

// ------------------------------
// COMPLETE / UNCOMPLETE TASK
// ------------------------------

async function toggleTask(id, completed) {
    try {
        await apiRequest(`${API_URL}/${id}`, {
            method: "PUT",
            body: JSON.stringify({ completed })
        });

        await getTasks();
        await loadCalendar();
        await refreshNotificationTasks();

        showToast(
            completed
                ? "Task marked as completed!"
                : "Task marked as pending."
        );
    } catch (error) {
        console.error("Toggle task error:", error);
        showToast(error.message, "error");
        await getTasks();
    }
}

// ------------------------------
// DELETE TASK
// ------------------------------

async function deleteTask(id) {
    const confirmed = await confirmDialog(
        "Are you sure you want to delete this task? This action cannot be undone."
    );

    if (!confirmed) return;

    try {
        await apiRequest(`${API_URL}/${id}`, {
            method: "DELETE"
        });

        await getTasks();
        await loadCalendar();
        await refreshNotificationTasks();

        showToast("Task deleted successfully!");
    } catch (error) {
        console.error("Delete task error:", error);
        showToast(error.message, "error");
    }
}

// ------------------------------
// FILTERS
// ------------------------------

searchInput.addEventListener("input", () => {
    clearTimeout(searchTimeout);

    searchTimeout = setTimeout(() => {
        currentPage = 1;
        getTasks();
    }, 350);
});

statusFilter.addEventListener("change", () => {
    currentPage = 1;
    getTasks();
});

priorityFilter.addEventListener("change", () => {
    currentPage = 1;
    getTasks();
});

categoryFilter.addEventListener("change", () => {
    currentPage = 1;
    getTasks();
});

// ------------------------------
// PAGINATION
// ------------------------------

$("previousBtn").addEventListener("click", () => {
    if (currentPage > 1) {
        currentPage--;
        getTasks();
    }
});

$("nextBtn").addEventListener("click", () => {
    if (currentPage < totalPages) {
        currentPage++;
        getTasks();
    }
});

// ------------------------------
// CALENDAR
// ------------------------------

async function loadCalendar() {
    const calendarMonth = $("calendarMonth");
    const calendarMessage = $("calendarMessage");
    const calendarGrid = $("calendarGrid");

    if (!calendarMonth || !calendarMessage || !calendarGrid) {
        console.error("Calendar HTML elements are missing.");
        return;
    }

    const year = calendarDate.getFullYear();
    const month = String(calendarDate.getMonth() + 1).padStart(2, "0");
    const monthString = `${year}-${month}`;

    calendarMonth.textContent = calendarDate.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric"
    });

    calendarMessage.textContent = "Loading calendar...";

    try {
        const data = await apiRequest(
            `${API_URL}/calendar?month=${monthString}`
        );

        calendarTasks = data.tasks || [];
        renderCalendar();

    } catch (error) {
        console.error("Calendar error:", error);

        calendarTasks = [];
        calendarGrid.querySelectorAll(".calendar-day").forEach(day => day.remove());

        calendarMessage.textContent =
            `Unable to load calendar: ${error.message}`;
    }
}

function renderCalendar() {
    const calendarGrid = $("calendarGrid");

    calendarGrid.querySelectorAll(".calendar-day").forEach(day => day.remove());

    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();

    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const startingDay = (firstDay.getDay() + 6) % 7;
    const daysInMonth = lastDay.getDate();

    const today = new Date();

    const todayString = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, "0"),
        String(today.getDate()).padStart(2, "0")
    ].join("-");

    for (let i = 0; i < startingDay; i++) {
        const emptyCell = document.createElement("div");
        emptyCell.className = "calendar-day empty";
        calendarGrid.appendChild(emptyCell);
    }

    for (let day = 1; day <= daysInMonth; day++) {
        const dateString = [
            year,
            String(month + 1).padStart(2, "0"),
            String(day).padStart(2, "0")
        ].join("-");

        const dayCell = document.createElement("div");
        dayCell.className = "calendar-day";

        if (dateString === todayString) dayCell.classList.add("today");

        const dayNumber = document.createElement("div");
        dayNumber.className = "day-number";
        dayNumber.textContent = day;

        dayCell.appendChild(dayNumber);

        const tasksForDay = calendarTasks.filter(task => {
            if (!task.dueDate) return false;
            return getDateInputValue(task.dueDate) === dateString;
        });

        tasksForDay.forEach(task => {
            const taskButton = document.createElement("button");
            taskButton.className = "calendar-task";

            if (task.completed) {
                taskButton.classList.add("calendar-task-completed");
            }

            taskButton.textContent = task.title;
            taskButton.title = `${task.title} - Click to edit`;

            taskButton.addEventListener("click", () => {
                openEditModal(task._id);
            });

            dayCell.appendChild(taskButton);
        });

        calendarGrid.appendChild(dayCell);
    }

    $("calendarMessage").textContent =
        `${calendarTasks.length} task(s) scheduled this month.`;
}

$("previousMonth").addEventListener("click", () => {
    calendarDate.setMonth(calendarDate.getMonth() - 1);
    loadCalendar();
});

$("nextMonth").addEventListener("click", () => {
    calendarDate.setMonth(calendarDate.getMonth() + 1);
    loadCalendar();
});

// ------------------------------
// KEYBOARD
// ------------------------------

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        hideModal(createModal);
        hideModal(editModal);
    }
});

// ------------------------------
// INITIALIZE
// ------------------------------

function updateTodayLabel() {
    $("todayLabel").textContent =
        new Date().toLocaleDateString("en-US", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        });
}

async function initializeApp() {
    if (!getAuthToken()) {
        redirectToLogin();
        return;
    }

    createNotificationContainer();
    createSortControl();

    setupTitleValidation("title");
    setupTitleValidation("editTitle");

    setupNotificationCenter();
    setupPriorityTaskActions();

    updateTodayLabel();

    await Promise.all([
        getTasks(),
        loadCalendar(),
        refreshNotificationTasks()
    ]);
}

initializeApp();

// ------------------------------
// PROFILE DROPDOWN MENU
// ------------------------------

const profileMenuToggle = $("profileMenuToggle");
const profileDropdown = $("profileDropdown");
const profileMenuLogout = $("profileMenuLogout");

function closeProfileDropdown() {
    if (!profileMenuToggle || !profileDropdown) return;

    profileDropdown.classList.remove("show");
    profileMenuToggle.setAttribute("aria-expanded", "false");
}

if (profileMenuToggle && profileDropdown) {
    profileMenuToggle.addEventListener("click", event => {
        event.stopPropagation();

        const isOpen = profileDropdown.classList.toggle("show");

        profileMenuToggle.setAttribute("aria-expanded", String(isOpen));
    });

    document.addEventListener("click", event => {
        if (
            !profileDropdown.contains(event.target) &&
            !profileMenuToggle.contains(event.target)
        ) {
            closeProfileDropdown();
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeProfileDropdown();
    });
}

// ------------------------------
// LOGOUT CONFIRMATION
// ------------------------------

const logoutModal = $("logoutModal");
const cancelLogout = $("cancelLogout");
const confirmLogout = $("confirmLogout");

if (profileMenuLogout && logoutModal) {
    profileMenuLogout.addEventListener("click", () => {
        closeProfileDropdown();
        logoutModal.classList.add("show");
    });
}

if (cancelLogout && logoutModal) {
    cancelLogout.addEventListener("click", () => {
        logoutModal.classList.remove("show");
    });
}

if (logoutModal) {
    logoutModal.addEventListener("click", event => {
        if (event.target === logoutModal) {
            logoutModal.classList.remove("show");
        }
    });
}

if (confirmLogout) {
    confirmLogout.addEventListener("click", () => {
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem("taskflowUser");
        window.location.href = "./login.html";
    });
}

// ------------------------------
// DISPLAY CONNECTED USER PROFILE
// ------------------------------

function displayUserProfile() {
    const savedUser = localStorage.getItem("taskflowUser");
    const profileName = $("profileName");
    const profileAvatar = $("profileAvatar");

    if (!profileName || !profileAvatar || !savedUser) return;

    try {
        const user = JSON.parse(savedUser);

        if (user.name) {
            profileName.textContent = user.name;
            profileAvatar.textContent =
                user.name.trim().charAt(0).toUpperCase() || "U";
        }
    } catch (error) {
        console.error("Unable to load user profile:", error);
    }
}

displayUserProfile();

// ------------------------------
// PERSONALIZED DASHBOARD GREETING
// ------------------------------

function displayDashboardGreeting() {
    const greetingTitle = $("greetingTitle");
    const greetingMessage = $("greetingMessage");

    if (!greetingTitle || !greetingMessage) return;

    let userName = "there";
    const savedUser = localStorage.getItem("taskflowUser");

    if (savedUser) {
        try {
            const user = JSON.parse(savedUser);

            if (user.name) {
                userName = user.name.trim().split(" ")[0];
            }
        } catch (error) {
            console.error("Unable to load user name:", error);
        }
    }

    const currentHour = new Date().getHours();

    let greeting;

    if (currentHour < 12) {
        greeting = "Good morning";
    } else if (currentHour < 18) {
        greeting = "Good afternoon";
    } else {
        greeting = "Good evening";
    }

    greetingTitle.textContent = `${greeting}, ${userName}!`;

    greetingMessage.textContent =
        "Welcome back to TaskFlow. Here's an overview of your tasks.";
}

displayDashboardGreeting();
