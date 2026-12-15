
// DISPLAY AUTH MESSAGES
function showAuthMessage(message, type = "error") {
    const authMessage = document.getElementById("authMessage");

    if (!authMessage) return;

    authMessage.textContent = message;
    authMessage.className = `auth-message ${type}`;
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

// LOGIN
const loginForm = document.getElementById("loginForm");

if (loginForm) {
    const loginButton = document.getElementById("loginButton");

    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        if (!email || !password) {
            showAuthMessage("Please complete all fields.");
            return;
        }

        loginButton.disabled = true;
        loginButton.textContent = "Signing in...";

        try {
            const data = await authRequest("/login", {
                method: "POST",
                body: JSON.stringify({ email, password })
            });

            if (!data.token) {
                throw new Error("Authentication token not received.");
            }

            localStorage.setItem(AUTH_TOKEN_KEY, data.token);

            if (data.user) {
                localStorage.setItem(
                    "taskflowUser",
                    JSON.stringify(data.user)
                );
            }

            showAuthMessage("Login successful!", "success");

            window.location.href = "./index.html";

        } catch (error) {
            showAuthMessage(error.message);
        } finally {
            loginButton.disabled = false;
            loginButton.textContent = "Sign In";
        }
    });
}

// REGISTER
const registerForm = document.getElementById("registerForm");

if (registerForm) {
    const registerButton = document.getElementById("registerButton");

    registerForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const name = document.getElementById("name").value.trim();
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const confirmPassword =
            document.getElementById("confirmPassword").value;

        if (!name || !email || !password || !confirmPassword) {
            showAuthMessage("Please complete all fields.");
            return;
        }

        if (name.length < 2 || name.length > 50) {
            showAuthMessage("Name must contain between 2 and 50 characters.");
            return;
        }

        const passwordError = validatePassword(password);

        if (passwordError) {
            showAuthMessage(passwordError);
            return;
        }

        if (password !== confirmPassword) {
            showAuthMessage("Passwords do not match.");
            return;
        }

        registerButton.disabled = true;
        registerButton.textContent = "Creating account...";

        try {
            const data = await authRequest("/register", {
                method: "POST",
                body: JSON.stringify({
                    name,
                    email,
                    password
                })
            });

            showAuthMessage(
                "Account created successfully! Redirecting to login...",
                "success"
            );

            registerForm.reset();

            setTimeout(() => {
                window.location.href = "./login.html";
            }, 1200);

        } catch (error) {
            showAuthMessage(error.message);
        } finally {
            registerButton.disabled = false;
            registerButton.textContent = "Create Account";
        }
    });
}
