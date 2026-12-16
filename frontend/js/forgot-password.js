
const FORGOT_API_URL = `${window.TASKFLOW_API_URL}/api/auth/forgot-password`;

const forgotPasswordForm = document.getElementById("forgotPasswordForm");
const emailInput = document.getElementById("email");
const forgotButton = document.getElementById("forgotButton");
const forgotMessage = document.getElementById("forgotMessage");

function showForgotMessage(message, type) {
    forgotMessage.textContent = message;
    forgotMessage.className = `auth-message ${type}`;
}

forgotPasswordForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = emailInput.value.trim();

    if (!email) {
        showForgotMessage("Please enter your email address.", "error");
        return;
    }

    forgotButton.disabled = true;
    forgotButton.textContent = "Sending...";

    try {
        const response = await fetch(FORGOT_API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to send reset link.");
        }

        showForgotMessage(
            "If an account exists with this email, a reset link will be sent.",
            "success"
        );

        forgotPasswordForm.reset();

    } catch (error) {
        showForgotMessage(error.message, "error");

    } finally {
        forgotButton.disabled = false;
        forgotButton.textContent = "Send Reset Link";
    }
});
