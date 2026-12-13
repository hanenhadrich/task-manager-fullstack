
const API_URL = "http://localhost:5000/api/tasks";
const PAGE_LIMIT = 5;

let currentPage = 1;
let totalPages = 1;
let calendarDate = new Date();
let calendarTasks = [];
let isLoading = false;
let searchTimeout;
let toastContainer;
let sortSelect;
let currentSort = "newest";

// ------------------------------
// DOM HELPERS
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
// SORT CONTROL
// ------------------------------

function createSortControl() {
    if (sortSelect) return;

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
        { value: "dueDate", text: "Due date" },
        { value: "priority", text: "Priority" },
        { value: "alphabetical", text: "Alphabetical (A-Z)" }
    ];

    options.forEach((option) => {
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
        outline: "none",
        minWidth: "170px"
    });

    sortSelect.value = currentSort;

    sortSelect.addEventListener("change", () => {
        currentSort = sortSelect.value;
        sortTasks();
        getTasks();
    });

    wrapper.append(label, sortSelect);

    taskContainer.parentNode.insertBefore(
        wrapper,
        taskContainer
    );
}

// ------------------------------
// SORT TASKS
// ------------------------------

function sortTasks() {
    // Sorting is applied to the tasks displayed
    // on the current page.

    return;
}

function sortTaskList(tasks) {
    const sortedTasks = [...tasks];

    const priorityOrder = {
        High: 1,
        Medium: 2,
        Low: 3
    };

    switch (currentSort) {
        case "dueDate":
            sortedTasks.sort((a, b) => {
                if (!a.dueDate && !b.dueDate) return 0;
                if (!a.dueDate) return 1;
                if (!b.dueDate) return -1;

                return new Date(a.dueDate) - new Date(b.dueDate);
            });
            break;

        case "priority":
            sortedTasks.sort((a, b) => {
                const priorityA = priorityOrder[a.priority] || 4;
                const priorityB = priorityOrder[b.priority] || 4;

                return priorityA - priorityB;
            });
            break;

        case "alphabetical":
            sortedTasks.sort((a, b) => {
                return (a.title || "").localeCompare(
                    b.title || "",
                    undefined,
                    { sensitivity: "base" }
                );
            });
            break;

        case "newest":
        default:
            sortedTasks.sort((a, b) => {
                return new Date(b.createdAt || 0) -
                    new Date(a.createdAt || 0);
            });
            break;
    }

    return sortedTasks;
}

// ------------------------------
// NOTIFICATION SYSTEM
// ------------------------------

function createNotificationContainer() {
    toastContainer = document.createElement("div");

    toastContainer.id = "toastContainer";

    Object.assign(toastContainer.style, {
        position: "fixed",
        top: "22px",
        right: "22px",
        zIndex: "9999",
        display: "flex",
        flexDirection: "column",
        gap: "10px",
        width: "min(360px, calc(100vw - 32px))",
        pointerEvents: "none"
    });

    document.body.appendChild(toastContainer);
}

function showToast(message, type = "success") {
    if (!toastContainer) {
        createNotificationContainer();
    }

    const colors = {
        success: {
            background: "#eaf8f1",
            border: "#1eaa78",
            text: "#167653",
            icon: "✓"
        },
        error: {
            background: "#fff0f1",
            border: "#e45d69",
            text: "#bd3947",
            icon: "!"
        },
        info: {
            background: "#edf5ff",
            border: "#478bdc",
            text: "#2867aa",
            icon: "i"
        }
    };

    const style = colors[type] || colors.info;

    const toast = document.createElement("div");

    Object.assign(toast.style, {
        display: "flex",
        alignItems: "center",
        gap: "12px",
        padding: "15px 17px",
        background: style.background,
        borderLeft: `4px solid ${style.border}`,
        borderRadius: "10px",
        boxShadow: "0 8px 25px rgba(0,0,0,.10)",
        color: style.text,
        fontFamily: "inherit",
        fontSize: "13px",
        fontWeight: "600",
        opacity: "0",
        transform: "translateX(20px)",
        transition: "all .25s ease",
        pointerEvents: "auto"
    });

    const icon = document.createElement("span");
    icon.textContent = style.icon;

    Object.assign(icon.style, {
        width: "25px",
        height: "25px",
        flex: "0 0 25px",
        display: "grid",
        placeItems: "center",
        borderRadius: "50%",
        background: style.border,
        color: "#fff",
        fontWeight: "800"
    });

    const text = document.createElement("span");
    text.textContent = message;
    text.style.flex = "1";

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.textContent = "×";

    Object.assign(closeButton.style, {
        border: "0",
        background: "transparent",
        color: style.text,
        fontSize: "20px",
        cursor: "pointer",
        padding: "0 3px"
    });

    closeButton.addEventListener("click", () => {
        removeToast(toast);
    });

    toast.append(icon, text, closeButton);
    toastContainer.appendChild(toast);

    requestAnimationFrame(() => {
        toast.style.opacity = "1";
        toast.style.transform = "translateX(0)";
    });

    let timeout = setTimeout(() => {
        removeToast(toast);
    }, 3500);

    toast.addEventListener("mouseenter", () => {
        clearTimeout(timeout);
    });

    toast.addEventListener("mouseleave", () => {
        timeout = setTimeout(() => {
            removeToast(toast);
        }, 1500);
    });

    return toast;
}

function removeToast(toast) {
    if (!toast || !toast.parentNode) return;

    toast.style.opacity = "0";
    toast.style.transform = "translateX(20px)";

    setTimeout(() => {
        toast.remove();
    }, 250);
}

// ------------------------------
// CUSTOM CONFIRMATION DIALOG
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

        const escapeHandler = (event) => {
            if (event.key === "Escape") {
                closeDialog(false);
            }
        };

        cancelButton.addEventListener("click", () => {
            closeDialog(false);
        });

        deleteButton.addEventListener("click", () => {
            closeDialog(true);
        });

        overlay.addEventListener("click", (event) => {
            if (event.target === overlay) {
                closeDialog(false);
            }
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
    return String(value).replace(/[&<>"']/g, (character) => {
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
    modal.classList.add("show");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");

    const firstInput = modal.querySelector(
        'input:not([type="hidden"]), textarea, select'
    );

    if (firstInput) {
        setTimeout(() => firstInput.focus(), 100);
    }
}

function hideModal(modal) {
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
// API REQUEST
// ------------------------------

async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {})
        }
    });

    let data;

    try {
        data = await response.json();
    } catch {
        data = {};
    }

    if (!response.ok) {
        throw new Error(
            data.message || `Request failed (${response.status})`
        );
    }

    return data;
}

// ------------------------------
// STATISTICS
// ------------------------------

async function loadStatistics() {
    try {
        const data = await apiRequest(
            `${API_URL}?page=1&limit=100`
        );

        const tasks = data.tasks || [];
        const total = data.totalTasks ?? tasks.length;

        const completed = tasks.filter(
            (task) => task.completed
        ).length;

        const pending = Math.max(0, total - completed);

        const rate = total > 0
            ? Math.round((completed / total) * 100)
            : 0;

        $("totalTasks").textContent = total;
        $("completedTasks").textContent = completed;
        $("pendingTasks").textContent = pending;
        $("completionRate").textContent = `${rate}%`;

    } catch (error) {
        console.error("Statistics error:", error);
    }
}

// ------------------------------
// GET AND DISPLAY TASKS
// ------------------------------

async function getTasks() {
    if (isLoading) return;

    isLoading = true;

    taskContainer.innerHTML =
        '<p class="loading-message">Loading tasks...</p>';

    const params = new URLSearchParams({
        page: currentPage,
        limit: PAGE_LIMIT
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

        renderTasks(sortTaskList(tasks));

        $("pageInfo").textContent =
            `Page ${currentPage} of ${totalPages}`;

        $("previousBtn").disabled = currentPage <= 1;
        $("nextBtn").disabled = currentPage >= totalPages;

    } catch (error) {
        console.error("Get tasks error:", error);

        taskContainer.innerHTML = `
            <p class="empty-message">
                Unable to load tasks. Please check that the backend is running.
                <br><br>${escapeHTML(error.message)}
            </p>
        `;
    } finally {
        isLoading = false;
    }

    await loadStatistics();
}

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

    taskContainer.innerHTML = tasks.map((task) => {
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

                        ${task.completed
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
// CREATE TASK MODAL
// ------------------------------

createTaskBtn.addEventListener("click", () => {
    taskForm.reset();

    $("priority").value = "Medium";
    $("category").value = "Other";

    showModal(createModal);
});

closeCreateModal.addEventListener("click", () => {
    hideModal(createModal);
});

cancelCreate.addEventListener("click", () => {
    hideModal(createModal);
});

createModal.addEventListener("click", (event) => {
    if (event.target === createModal) {
        hideModal(createModal);
    }
});

taskForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const saveButton = $("saveTaskBtn");

    const task = {
        title: $("title").value.trim(),
        description: $("description").value.trim(),
        priority: $("priority").value,
        category: $("category").value,
        dueDate: $("dueDate").value || null
    };

    if (task.title.length < 3) {
        showToast("The title must contain at least 3 characters.", "error");
        return;
    }

    saveButton.disabled = true;
    saveButton.textContent = "Saving...";

    try {
        await apiRequest(API_URL, {
            method: "POST",
            body: JSON.stringify(task)
        });

        taskForm.reset();
        hideModal(createModal);

        currentPage = 1;

        await getTasks();
        await loadCalendar();

        showToast("Task created successfully!", "success");

    } catch (error) {
        console.error("Create task error:", error);
        showToast(error.message, "error");
    } finally {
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

$("closeModal").addEventListener("click", () => {
    hideModal(editModal);
});

$("cancelEdit").addEventListener("click", () => {
    hideModal(editModal);
});

editModal.addEventListener("click", (event) => {
    if (event.target === editModal) {
        hideModal(editModal);
    }
});

editTaskForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const id = $("editTaskId").value;

    const updatedTask = {
        title: $("editTitle").value.trim(),
        description: $("editDescription").value.trim(),
        priority: $("editPriority").value,
        category: $("editCategory").value,
        dueDate: $("editDueDate").value || null
    };

    try {
        await apiRequest(`${API_URL}/${id}`, {
            method: "PUT",
            body: JSON.stringify(updatedTask)
        });

        hideModal(editModal);

        await getTasks();
        await loadCalendar();

        showToast("Task updated successfully!", "success");

    } catch (error) {
        console.error("Update task error:", error);
        showToast(error.message, "error");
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

        showToast(
            completed
                ? "Task marked as completed!"
                : "Task marked as pending.",
            "success"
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

        showToast("Task deleted successfully!", "success");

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
    const year = calendarDate.getFullYear();
    const month = String(calendarDate.getMonth() + 1).padStart(2, "0");

    const monthString = `${year}-${month}`;

    $("calendarMonth").textContent =
        calendarDate.toLocaleDateString("en-US", {
            month: "long",
            year: "numeric"
        });

    try {
        const data = await apiRequest(
            `${API_URL}/calendar?month=${monthString}`
        );

        calendarTasks = data.tasks || [];

        renderCalendar();

    } catch (error) {
        console.error("Calendar error:", error);

        $("calendarMessage").textContent =
            "Unable to load calendar tasks.";
    }
}

function renderCalendar() {
    const calendarGrid = $("calendarGrid");

    calendarGrid.querySelectorAll(".calendar-day").forEach((day) => {
        day.remove();
    });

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

        if (dateString === todayString) {
            dayCell.classList.add("today");
        }

        const dayNumber = document.createElement("div");
        dayNumber.className = "day-number";
        dayNumber.textContent = day;

        dayCell.appendChild(dayNumber);

        const tasksForDay = calendarTasks.filter((task) => {
            if (!task.dueDate) return false;

            return getDateInputValue(task.dueDate) === dateString;
        });

        tasksForDay.forEach((task) => {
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

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        hideModal(createModal);
        hideModal(editModal);
    }
});

// ------------------------------
// INITIALIZE APP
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
    createNotificationContainer();
    createSortControl();
    updateTodayLabel();

    await Promise.all([
        getTasks(),
        loadCalendar()
    ]);
}

initializeApp();
