
const resetPasswordForm = document.getElementById("resetPasswordForm");
const passwordInput = document.getElementById("password");
const confirmPasswordInput = document.getElementById("confirmPassword");
const resetButton = document.getElementById("resetButton");
const resetMessage = document.getElementById("resetMessage");

// Backend API
const API_URL = `${window.TASKFLOW_API_URL}/api/auth`;

// Get token from URL
const urlParams = new URLSearchParams(window.location.search);
const resetToken = urlParams.get("token");

// Display message
function showResetMessage(message, type = "error") {
    resetMessage.textContent = message;
    resetMessage.className = `auth-message ${type}`;
}

// PASSWORD VALIDATION
function validatePassword(password) {
    if (password.length < 8) {
        return "Password must contain at least 8 characters.";
    }

    if (!/[A-Z]/.test(password)) {
        return "Password must contain at least one uppercase letter.";
    }

    if (!/[a-z]/.test(password)) {
        return "Password must contain at least one lowercase letter.";
    }

    if (!/[0-9]/.test(password)) {
        return "Password must contain at least one number.";
    }

    if (!/[!@#$%^&*(),.?":{}|<>_\-+=\[\]\\\/;'`~]/.test(password)) {
        return "Password must contain at least one special character.";
    }

    return null;
}

// CHECK TOKEN
if (!resetToken) {
    showResetMessage(
        "Invalid or missing reset link. Please request a new one.",
        "error"
    );

    resetButton.disabled = true;
}

// RESET PASSWORD
resetPasswordForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    if (!resetToken) {
        showResetMessage(
            "Invalid reset link. Please request a new one.",
            "error"
        );
        return;
    }

    const password = passwordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    // Validate password
    const passwordError = validatePassword(password);

    if (passwordError) {
        showResetMessage(passwordError, "error");
        passwordInput.focus();
        return;
    }

    // Check passwords match
    if (password !== confirmPassword) {
        showResetMessage(
            "Passwords do not match.",
            "error"
        );
        confirmPasswordInput.focus();
        return;
    }

    resetButton.disabled = true;
    resetButton.textContent = "Updating...";

    try {
        const response = await fetch(`${API_URL}/reset-password`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                token: resetToken,
                password: password
            })
        });

        const data = await response.json();

        if (!response.ok || data.success === false) {
            throw new Error(
                data.message || "Unable to reset password."
            );
        }

        showResetMessage(
            "Password reset successfully! Redirecting to login...",
            "success"
        );

        resetPasswordForm.reset();

        setTimeout(() => {
            window.location.href = "./login.html";
        }, 2000);

    } catch (error) {
        console.error("Reset password error:", error);

        showResetMessage(
            error.message || "Something went wrong. Please try again.",
            "error"
        );

    } finally {
        resetButton.disabled = false;
        resetButton.textContent = "Reset Password";
    }
});
