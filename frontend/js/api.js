
const AUTH_API_URL = `${window.TASKFLOW_API_URL}/api/auth`;
const AUTH_TOKEN_KEY = "taskflowToken";

async function authRequest(endpoint, options = {}) {
    const response = await fetch(`${AUTH_API_URL}${endpoint}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {})
        }
    });

    let data = {};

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
