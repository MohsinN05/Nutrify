document.addEventListener("DOMContentLoaded", function() {
    const form = document.getElementById('signupForm');
    const password = document.getElementById('password');
    const confirmPassword = document.getElementById('confirmPassword');
    const submitBtn = document.getElementById('submitBtn');

    // Helper: Show Error below specific field or general area
    function showError(id, msg) {
        const errorDiv = document.getElementById(id);
        if (errorDiv) {
            errorDiv.textContent = msg;
            errorDiv.style.display = 'block';
        }
    }

    form.addEventListener('submit', async function(e) {
        e.preventDefault(); // Stop standard form submission

        // Hide all existing error messages
        document.querySelectorAll('.error-message').forEach(el => el.style.display = 'none');

        // Gather Values
        const name = document.getElementById('name').value.trim();
        const email = document.getElementById('email').value.trim();
        const pwd = password.value;
        const confirmPwd = confirmPassword.value;
        const age = parseInt(document.getElementById('age').value);
        const gender = document.getElementById('gender').value;

        // --- VALIDATION LOGIC ---
        let isValid = true;

        if (name.length < 2) { 
            showError('nameError', 'Name must be at least 2 characters'); 
            isValid = false; 
        }
        
        // Basic Email Regex
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { 
            showError('emailError', 'Enter a valid email address'); 
            isValid = false; 
        }

        if (pwd.length < 6) { 
            showError('passwordError', 'Password must be at least 6 characters'); 
            isValid = false; 
        }

        if (pwd !== confirmPwd) { 
            showError('confirmPasswordError', 'Passwords do not match'); 
            isValid = false; 
        }

        if (isNaN(age) || age < 13 || age > 120) { 
            showError('ageError', 'Age must be between 13 and 120'); 
            isValid = false; 
        }

        if (!gender) { 
            showError('genderError', 'Select a gender'); 
            isValid = false; 
        }

        if (!isValid) return; // Stop if any check failed

        // --- BACKEND REQUEST ---
        submitBtn.disabled = true;
        submitBtn.textContent = 'Creating account...';

        try {
            // Note: Your backend expects 'password', we are sending 'pwd' as 'password'
            const response = await fetch("http://localhost:8080/api/auth/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ 
                    name: name, 
                    email: email, 
                    password: pwd, 
                    age: age, 
                    gender: gender 
                })
            });

            const data = await response.json();

            if (response.ok) {
                // Success: Redirect to Login with query param for the success banner
                // Ensure your folder structure matches this path!
                window.location.href = "../LoginPage/index.html?registered=true";
            } else {
                // Backend Error (e.g., "Email already exists")
                showError('generalError', data.error || 'Registration failed');
            }
        } catch (err) {
            console.error(err);
            showError('generalError', 'Server connection error. Is the backend running?');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Create Account';
        }
    });
});