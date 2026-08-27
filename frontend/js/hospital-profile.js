/**
 * BBMS Hospital Profile Script (hospital-profile.js)
 * 
 * Handles loading authenticated hospital profile (GET /api/hospitals/profile)
 * and submitting initial profile creation (POST /api/hospitals/profile).
 * Profile details are displayed strictly READ-ONLY once created.
 */

// Base URL for the Express backend API
const API_BASE_URL = 'http://localhost:5000';

/**
 * Handle unauthorized state by clearing storage and redirecting to login.
 */
function handleUnauthorized() {
    console.warn('Authentication token invalid, expired, or missing. Redirecting to login.');
    localStorage.removeItem('bbms_token');
    localStorage.removeItem('bbms_user');
    localStorage.removeItem('bbms_role');
    window.location.href = '../login.html';
}

/**
 * Format ISO date string into user-friendly localized date string
 * 
 * @param {string} dateString 
 * @returns {string} Formatted date string
 */
function formatDate(dateString) {
    if (!dateString) return 'N/A';
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    return new Date(dateString).toLocaleDateString(undefined, options);
}

/**
 * Display a user feedback message in the specified UI container.
 * 
 * @param {HTMLElement} element 
 * @param {string} text 
 * @param {string} type 
 */
function showMessage(element, text, type) {
    if (!element) return;
    element.textContent = text;
    element.className = 'form-message';
    if (type) {
        element.classList.add(type);
    }
}

/**
 * Handle Logout Action
 */
function handleLogout() {
    localStorage.removeItem('bbms_token');
    localStorage.removeItem('bbms_user');
    localStorage.removeItem('bbms_role');
    window.location.href = '../login.html';
}

/**
 * Fetch and display Hospital Profile (GET /api/hospitals/profile)
 * 
 * @param {string} token - JWT authentication token
 */
async function fetchHospitalProfile(token) {
    const profileCard = document.getElementById('profileCard');
    const profileFormCard = document.getElementById('profileFormCard');
    const loadingState = document.getElementById('loadingState');
    const profileNoticeBanner = document.getElementById('profileNoticeBanner');

    try {
        const response = await fetch(`${API_BASE_URL}/api/hospitals/profile`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (response.status === 401) {
            handleUnauthorized();
            return;
        }

        const data = await response.json();

        // Hide loading state
        if (loadingState) loadingState.style.display = 'none';

        if (response.status === 200 && data.data) {
            const h = data.data;

            // Populate Read-Only Profile View
            document.getElementById('displayHospitalName').textContent = h.hospital_name || 'N/A';
            document.getElementById('displayLicenseNumber').textContent = h.license_number || 'N/A';
            document.getElementById('displayFullName').textContent = h.full_name || 'N/A';
            document.getElementById('displayEmail').textContent = h.email || 'N/A';
            document.getElementById('displayPhone').textContent = h.phone || 'N/A';
            document.getElementById('displayAddress').textContent = h.address || 'N/A';
            document.getElementById('displayCity').textContent = h.city || 'N/A';
            document.getElementById('displayCreatedAt').textContent = formatDate(h.created_at);

            // Display Read-Only Profile Card and Notice
            if (profileNoticeBanner) profileNoticeBanner.style.display = 'block';
            if (profileCard) profileCard.style.display = 'block';
            if (profileFormCard) profileFormCard.style.display = 'none';

        } else if (response.status === 404) {
            // Profile does not exist yet -> Render Initial Profile Creation Form
            if (profileNoticeBanner) profileNoticeBanner.style.display = 'none';
            if (profileCard) profileCard.style.display = 'none';
            if (profileFormCard) profileFormCard.style.display = 'block';
        } else {
            console.error('Failed to fetch hospital profile:', data.message);
        }
    } catch (error) {
        console.error('Error connecting to backend:', error);
        if (loadingState) loadingState.style.display = 'none';
    }
}

/**
 * Handle Initial Hospital Profile Creation Form Submission (POST /api/hospitals/profile)
 * 
 * @param {Event} event 
 * @param {string} token 
 */
async function handleCreateHospitalProfile(event, token) {
    event.preventDefault();

    const formMessage = document.getElementById('formMessage');
    const submitBtn = document.getElementById('submitBtn');

    // Extract form field values
    const hospitalName = document.getElementById('hospital_name').value.trim();
    const licenseNumber = document.getElementById('license_number').value.trim();
    const address = document.getElementById('address').value.trim();
    const city = document.getElementById('city').value.trim();

    // Validate presence of all required fields
    if (!hospitalName || !licenseNumber || !address || !city) {
        showMessage(formMessage, 'All fields (Hospital Name, License Number, Address, City) are required.', 'error');
        return;
    }

    showMessage(formMessage, 'Creating hospital profile...', 'info');
    if (submitBtn) submitBtn.disabled = true;

    try {
        const response = await fetch(`${API_BASE_URL}/api/hospitals/profile`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                hospital_name: hospitalName,
                license_number: licenseNumber,
                address: address,
                city: city
            })
        });

        const data = await response.json();

        if (response.status === 201) {
            showMessage(formMessage, 'Hospital profile created successfully!', 'success');
            event.target.reset();

            // Refresh profile view after short pause
            setTimeout(() => {
                fetchHospitalProfile(token);
            }, 1000);

        } else if (response.status === 409) {
            showMessage(formMessage, 'Hospital profile already exists.', 'error');
        } else if (response.status === 401) {
            handleUnauthorized();
        } else {
            const errorMessage = data.message || 'Failed to create hospital profile.';
            showMessage(formMessage, errorMessage, 'error');
        }
    } catch (error) {
        console.error('Error creating hospital profile:', error);
        showMessage(formMessage, 'Unable to connect to server. Please check if backend is running.', 'error');
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

// Attach event listeners when DOM content is loaded
document.addEventListener('DOMContentLoaded', () => {
    // 1. Authenticated Page Guard: Verify token presence and HOSPITAL role
    const token = localStorage.getItem('bbms_token');
    const role = localStorage.getItem('bbms_role');

    if (!token || role !== 'HOSPITAL') {
        handleUnauthorized();
        return;
    }

    // 2. Attach Logout Listener
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            handleLogout();
        });
    }

    // 3. Attach Create Profile Form Listener
    const createHospitalProfileForm = document.getElementById('createHospitalProfileForm');
    if (createHospitalProfileForm) {
        createHospitalProfileForm.addEventListener('submit', (e) => handleCreateHospitalProfile(e, token));
    }

    // 4. Fetch Initial Hospital Profile
    fetchHospitalProfile(token);
});
