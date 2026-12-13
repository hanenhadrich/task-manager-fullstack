
// Display messages
function showAuthMessage(message, type = "error") {
    const authMessage = document.getElementById("authMessage");

    if (!authMessage) return;

    authMessage.textContent = message;
    authMessage.className = `auth-message ${type}`;
}

// Display messages
function showAuthMessage(message, type = "error") {
    const authMessage = document.getElementById("authMessage");

    if (!authMessage) return;

    authMessage.textContent = message;
    authMessage.className = `auth-message ${type}`;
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

        if (name.length < 2) {
            showAuthMessage("Name must contain at least 2 characters.");
            return;
        }

        if (password.length < 6) {
            showAuthMessage("Password must contain at least 6 characters.");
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
