
const PROFILE_API_URL = `${window.TASKFLOW_API_URL}/api/auth/me`;
const PROFILE_TOKEN_KEY = "taskflowToken";

const profileForm = document.getElementById("profileForm");
const profileName = document.getElementById("profileName");
const profileEmail = document.getElementById("profileEmail");
const profileAvatar = document.getElementById("profileAvatar");
const profileMessage = document.getElementById("profileMessage");
const saveProfileBtn = document.getElementById("saveProfileBtn");

function showProfileMessage(message, type) {
    profileMessage.textContent = message;
    profileMessage.className = `profile-message ${type}`;
}

function updateAvatar(name) {
    profileAvatar.textContent = name.trim().charAt(0).toUpperCase() || "U";
}

async function profileRequest(url, options = {}) {
    const token = localStorage.getItem(PROFILE_TOKEN_KEY);

    if (!token) {
        window.location.href = "./login.html";
        throw new Error("Session expirée. Veuillez vous reconnecter.");
    }

    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            ...(options.headers || {})
        }
    });

    const data = await response.json().catch(() => ({}));

    if (response.status === 401) {
        localStorage.removeItem(PROFILE_TOKEN_KEY);
        localStorage.removeItem("taskflowUser");
        window.location.href = "./login.html";
        throw new Error("Session expirée. Veuillez vous reconnecter.");
    }

    if (!response.ok) {
        throw new Error(data.message || "Une erreur est survenue.");
    }

    return data;
}

async function loadProfile() {
    try {
        const data = await profileRequest(PROFILE_API_URL);

        profileName.value = data.user.name;
        profileEmail.value = data.user.email;

        updateAvatar(data.user.name);

        localStorage.setItem(
            "taskflowUser",
            JSON.stringify(data.user)
        );

    } catch (error) {
        showProfileMessage(error.message, "error");
    }
}

profileName.addEventListener("input", () => {
    updateAvatar(profileName.value);
});

profileForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const name = profileName.value.trim();
    const email = profileEmail.value.trim();

    if (name.length < 2 || name.length > 50) {
        showProfileMessage(
            "Le nom doit contenir entre 2 et 50 caractères.",
            "error"
        );
        return;
    }

    if (!email) {
        showProfileMessage(
            "Veuillez saisir une adresse e-mail.",
            "error"
        );
        return;
    }

    saveProfileBtn.disabled = true;
    saveProfileBtn.textContent = "Enregistrement...";

    try {
        const data = await profileRequest(PROFILE_API_URL, {
            method: "PUT",
            body: JSON.stringify({ name, email })
        });

        localStorage.setItem(
            "taskflowUser",
            JSON.stringify(data.user)
        );

        profileName.value = data.user.name;
        profileEmail.value = data.user.email;

        updateAvatar(data.user.name);

        showProfileMessage(
            "Votre profil a été mis à jour avec succès !",
            "success"
        );

    } catch (error) {
        showProfileMessage(error.message, "error");
    } finally {
        saveProfileBtn.disabled = false;
        saveProfileBtn.textContent = "Enregistrer les modifications";
    }
});

loadProfile();
