/**
 * BBMS Frontend Authentication Script (auth.js)
 * 
 * Handles user registration and login using Vanilla JavaScript, Fetch API,
 * DOM manipulation, and LocalStorage.
 */

// Base URL for the Express backend API
const API_BASE_URL = 'http://localhost:5000';

/**
 * Display a user feedback message in the specified UI container.
 * 
 * @param {HTMLElement} element - The message container div element
 * @param {string} text - The message text to display
 * @param {string} type - Message type: 'success', 'error', or 'info'
 */
function showMessage(element, text, type) {
    if (!element) return;
    
    // Set message text
    element.textContent = text;
    
    // Clear previous state classes and add new status class
    element.className = 'form-message';
    if (type) {
        element.classList.add(type);
    }
}

/**
 * Handle User Registration Form Submission
 */
async function handleRegister(event) {
    event.preventDefault(); // Prevent standard browser form submit page reload

    const messageDiv = document.getElementById('registerMessage');
    const submitBtn = event.target.querySelector('button[type="submit"]');

    // Extract form field values
    const fullName = document.getElementById('name').value.trim();
    const email = document.getElementById('email').value.trim();
    const phone = document.getElementById('phone').value.trim();
    const password = document.getElementById('password').value;
    const role = document.getElementById('role').value;
    const dateOfBirth = document.getElementById('date_of_birth') ? document.getElementById('date_of_birth').value : '';

    // Frontend Input Validation
    if (!fullName || !email || !phone || !password || !role || !dateOfBirth) {
        showMessage(messageDiv, 'Please fill in all required fields, including Date of Birth.', 'error');
        return;
    }

    if (password.length < 6) {
        showMessage(messageDiv, 'Password must be at least 6 characters long.', 'error');
        return;
    }

    // Validate DOB in frontend before submitting
    const birthDate = new Date(dateOfBirth);
    const today = new Date();

    if (isNaN(birthDate.getTime())) {
        showMessage(messageDiv, 'Invalid Date of Birth format.', 'error');
        return;
    }

    const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const birthDateMidnight = new Date(birthDate.getFullYear(), birthDate.getMonth(), birthDate.getDate());

    if (birthDateMidnight > todayMidnight) {
        showMessage(messageDiv, 'Date of birth cannot be in the future.', 'error');
        return;
    }

    let age = todayMidnight.getFullYear() - birthDateMidnight.getFullYear();
    const m = todayMidnight.getMonth() - birthDateMidnight.getMonth();
    if (m < 0 || (m === 0 && todayMidnight.getDate() < birthDateMidnight.getDate())) {
        age--;
    }

    if (age < 18) {
        const errMsg = role === 'HOSPITAL' 
            ? 'You must be at least 18 years old to register as a hospital administrator.'
            : 'You must be at least 18 years old to register as a donor.';
        showMessage(messageDiv, errMsg, 'error');
        return;
    }

    // Indicate loading state
    showMessage(messageDiv, 'Creating your account...', 'info');
    if (submitBtn) submitBtn.disabled = true;

    try {
        // Send registration POST request to backend API
        const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                full_name: fullName,
                email: email,
                password: password,
                role: role,
                phone: phone,
                date_of_birth: dateOfBirth
            })
        });

        const data = await response.json();

        if (response.status === 201) {
            // Success: Registration complete
            showMessage(messageDiv, 'Registration successful! Redirecting to login...', 'success');
            event.target.reset(); // Reset form fields
            
            // Redirect to login page after 1.5 seconds
            setTimeout(() => {
                window.location.href = 'login.html';
            }, 1500);
        } else {
            // Handle backend errors (e.g. 400 Bad Request or 409 Duplicate Email)
            const errorMessage = data.message || 'Registration failed. Please try again.';
            showMessage(messageDiv, errorMessage, 'error');
        }
    } catch (error) {
        console.error('Registration network error:', error);
        showMessage(messageDiv, 'Unable to connect to server. Please ensure the backend is running.', 'error');
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

/**
 * Handle User Login Form Submission
 */
async function handleLogin(event) {
    event.preventDefault(); // Prevent standard browser form submit page reload

    const messageDiv = document.getElementById('loginMessage');
    const submitBtn = event.target.querySelector('button[type="submit"]');

    // Extract form field values
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    // Frontend Input Validation
    if (!email || !password) {
        showMessage(messageDiv, 'Please enter both email and password.', 'error');
        return;
    }

    // Indicate loading state
    showMessage(messageDiv, 'Logging in...', 'info');
    if (submitBtn) submitBtn.disabled = true;

    try {
        // Send login POST request to backend API
        const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                email: email,
                password: password
            })
        });

        const data = await response.json();

        if (response.status === 200 && data.token) {
            // Store Authentication Credentials in LocalStorage
            localStorage.setItem('bbms_token', data.token);
            localStorage.setItem('bbms_user', JSON.stringify(data.user));
            localStorage.setItem('bbms_role', data.user.role);

            showMessage(messageDiv, `Login successful! Welcome, ${data.user.full_name}.`, 'success');

            // Redirect based on backend user role after a brief pause
            setTimeout(() => {
                const userRole = data.user.role;
                if (userRole === 'DONOR') {
                    window.location.href = 'donor/dashboard.html';
                } else if (userRole === 'HOSPITAL') {
                    window.location.href = 'hospital/dashboard.html';
                } else if (userRole === 'ADMIN') {
                    window.location.href = 'admin/dashboard.html';
                } else {
                    window.location.href = 'index.html';
                }
            }, 1000);
        } else {
            // Handle backend login errors (e.g. 401 Invalid Credentials)
            const errorMessage = data.message || 'Invalid email or password.';
            showMessage(messageDiv, errorMessage, 'error');
        }
    } catch (error) {
        console.error('Login network error:', error);
        showMessage(messageDiv, 'Unable to connect to server. Please ensure the backend is running.', 'error');
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

// Attach event listeners when the DOM content is fully loaded
document.addEventListener('DOMContentLoaded', () => {
    // Check if Register Form exists on the current page
    const registerForm = document.getElementById('registerForm');
    if (registerForm) {
        registerForm.addEventListener('submit', handleRegister);

        const dobInput = document.getElementById('date_of_birth');
        const dobNotice = document.getElementById('dobNotice');
        const submitBtn = registerForm.querySelector('button[type="submit"]');

        if (dobInput) {
            dobInput.addEventListener('change', () => {
                const dobVal = dobInput.value;
                if (!dobVal) {
                    if (dobNotice) dobNotice.textContent = '';
                    return;
                }
                const parts = dobVal.split('-');
                if (parts.length !== 3) return;

                const bYear = parseInt(parts[0], 10);
                const bMonth = parseInt(parts[1], 10) - 1;
                const bDay = parseInt(parts[2], 10);

                const now = new Date();
                const todayYear = now.getFullYear();
                const todayMonth = now.getMonth();
                const todayDay = now.getDate();

                if (bYear > todayYear || (bYear === todayYear && bMonth > todayMonth) || (bYear === todayYear && bMonth === todayMonth && bDay > todayDay)) {
                    if (dobNotice) {
                        dobNotice.style.color = '#ef4444';
                        dobNotice.textContent = '❌ Date of birth cannot be in the future.';
                    }
                    if (submitBtn) submitBtn.disabled = true;
                    return;
                }

                let age = todayYear - bYear;
                const monthDiff = todayMonth - bMonth;
                if (monthDiff < 0 || (monthDiff === 0 && todayDay < bDay)) {
                    age--;
                }

                if (age < 18) {
                    if (dobNotice) {
                        dobNotice.style.color = '#ef4444';
                        dobNotice.textContent = '❌ You must be at least 18 years old to register.';
                    }
                    if (submitBtn) submitBtn.disabled = true;
                } else {
                    if (dobNotice) {
                        dobNotice.style.color = '#10b981';
                        dobNotice.textContent = '✓ Age requirement satisfied.';
                    }
                    if (submitBtn) submitBtn.disabled = false;
                }
            });
        }
    }

    // Check if Login Form exists on the current page
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
});
