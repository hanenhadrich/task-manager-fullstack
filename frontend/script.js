
const API_URL = "http://localhost:5000/api/tasks";

const taskForm = document.getElementById("taskForm");
const taskContainer = document.getElementById("taskContainer");
const searchInput = document.getElementById("searchInput");
const statusFilter = document.getElementById("statusFilter");

const previousBtn = document.getElementById("previousBtn");
const nextBtn = document.getElementById("nextBtn");
const pageInfo = document.getElementById("pageInfo");

let currentPage = 1;
const limit = 5;

document.getElementById("todayLabel").textContent =
    new Date().toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric"
    });


// =====================================
// GET - Récupérer les tâches
// =====================================

async function getTasks() {
    try {
        const params = new URLSearchParams();

        params.append("page", currentPage);
        params.append("limit", limit);

        if (searchInput.value.trim()) {
            params.append("search", searchInput.value.trim());
        }

        if (statusFilter.value !== "all") {
            params.append("completed", statusFilter.value);
        }

        const response = await fetch(`${API_URL}?${params}`);

        if (!response.ok) {
            throw new Error("Unable to load tasks");
        }

        const data = await response.json();

        displayTasks(data.tasks);

        pageInfo.textContent =
            `Page ${data.currentPage} / ${data.totalPages}`;

        previousBtn.disabled = currentPage <= 1;
        nextBtn.disabled = currentPage >= data.totalPages;

        await updateStatistics();

    } catch (error) {
        console.error(error);
        taskContainer.textContent =
            "Unable to load tasks. Check your server.";
    }
}


// =====================================
// Statistiques globales
// =====================================

async function updateStatistics() {
    try {
        const response = await fetch(`${API_URL}?page=1&limit=100`);

        if (!response.ok) {
            throw new Error("Unable to load statistics");
        }

        const data = await response.json();
        const tasks = data.tasks;

        const total = data.totalTasks;
        const completed = tasks.filter(task => task.completed).length;
        const pending = total - completed;

        const rate = total === 0
            ? 0
            : Math.round((completed / total) * 100);

        document.getElementById("totalTasks").textContent = total;
        document.getElementById("completedTasks").textContent = completed;
        document.getElementById("pendingTasks").textContent = pending;
        document.getElementById("completionRate").textContent = `${rate}%`;

    } catch (error) {
        console.error("Statistics error:", error);
    }
}


// =====================================
// Afficher les tâches
// =====================================

function displayTasks(tasks) {
    taskContainer.innerHTML = "";

    if (tasks.length === 0) {
        taskContainer.textContent = "No tasks found.";
        return;
    }

    tasks.forEach(task => {
        const card = document.createElement("div");
        card.className = "task-card";

        const information = document.createElement("div");

        const title = document.createElement("h3");
        title.textContent = task.title;

        const description = document.createElement("p");
        description.textContent =
            task.description || "No description";

        const status = document.createElement("span");
        status.className = task.completed
            ? "completed"
            : "pending";

        status.textContent = task.completed
            ? "✓ Completed"
            : "◷ Pending";

        information.append(title, description, status);

        const actions = document.createElement("div");
        actions.className = "task-actions";

        const toggleButton = document.createElement("button");
        toggleButton.textContent = task.completed
            ? "Mark Pending"
            : "✓ Complete";

        toggleButton.addEventListener("click", () => {
            updateTask(task._id, !task.completed);
        });

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Delete";
        deleteButton.className = "delete-btn";

        deleteButton.addEventListener("click", () => {
            deleteTask(task._id);
        });

        actions.append(toggleButton, deleteButton);
        card.append(information, actions);

        taskContainer.appendChild(card);
    });
}


// =====================================
// POST - Ajouter une tâche
// =====================================

taskForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const title = document.getElementById("title").value.trim();
    const description =
        document.getElementById("description").value.trim();

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ title, description })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to create task");
        }

        taskForm.reset();
        currentPage = 1;

        await getTasks();

    } catch (error) {
        alert(error.message);
    }
});


// =====================================
// PUT - Modifier le statut
// =====================================

async function updateTask(id, completed) {
    try {
        const response = await fetch(`${API_URL}/${id}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ completed })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to update task");
        }

        await getTasks();

    } catch (error) {
        alert(error.message);
    }
}


// =====================================
// DELETE - Supprimer une tâche
// =====================================

async function deleteTask(id) {
    const confirmation =
        confirm("Are you sure you want to delete this task?");

    if (!confirmation) return;

    try {
        const response = await fetch(`${API_URL}/${id}`, {
            method: "DELETE"
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to delete task");
        }

        await getTasks();

    } catch (error) {
        alert(error.message);
    }
}


// =====================================
// Recherche et filtre
// =====================================

searchInput.addEventListener("input", () => {
    currentPage = 1;
    getTasks();
});

statusFilter.addEventListener("change", () => {
    currentPage = 1;
    getTasks();
});


// =====================================
// Pagination
// =====================================

previousBtn.addEventListener("click", () => {
    if (currentPage > 1) {
        currentPage--;
        getTasks();
    }
});

nextBtn.addEventListener("click", () => {
    currentPage++;
    getTasks();
});


// =====================================
// Initialisation
// =====================================

getTasks();
