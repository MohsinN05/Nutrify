// 1. Toggle Password Visibility
function togglePassword() {
    const passwordInput = document.getElementById('password');
    const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
    passwordInput.setAttribute('type', type);
}

// 2. Helper to Show Errors
function showError(elementId, message) {
    const errorDiv = document.getElementById(elementId);
    if (errorDiv) {
        errorDiv.textContent = message;
        errorDiv.style.display = 'block';
    }
}

// 3. Check for "?registered=true" in URL
window.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('registered') === 'true') {
        const welcomeMsg = document.getElementById('welcomeMessage');
        if (welcomeMsg) welcomeMsg.style.display = 'block';
    }
});

// 4. Handle Login Submission
document.getElementById('loginForm').addEventListener('submit', async function (e) {
    e.preventDefault();

    // Clear previous errors
    document.querySelectorAll('.error-message').forEach(el => el.style.display = 'none');

    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const rememberMe = document.getElementById('rememberMe').checked;
    const submitBtn = document.getElementById('submitBtn');

    // Basic Validation
    let isValid = true;
    if (!email) { showError('emailError', 'Email is required'); isValid = false; }
    if (!password) { showError('passwordError', 'Password is required'); isValid = false; }
    if (!isValid) return;

    // Loading State
    submitBtn.disabled = true;
    submitBtn.innerHTML = '⏳ Logging in...';

    try {
        const response = await fetch("http://localhost:8080/api/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Login failed. Please check your credentials.');
        }

        // --- SUCCESS ---
        // Save User Data & Token
        const userToSave = JSON.stringify(data.user);
        const tokenToSave = data.token;

        if (rememberMe) {
            localStorage.setItem("nutrify_user", userToSave);
            localStorage.setItem("nutrify_token", tokenToSave);
        } else {
            sessionStorage.setItem("nutrify_user", userToSave);
            sessionStorage.setItem("nutrify_token", tokenToSave);
        }

        // Redirect to Dashboard
        // Ensure your Dashboard folder is named "Dashboard" and contains "index.html"
        window.location.href = "../Dashboard/index.html";

    } catch (error) {
        console.error(error);
        showError('loginError', error.message);
        submitBtn.disabled = false;
        submitBtn.innerHTML = 'Login';
    }
});