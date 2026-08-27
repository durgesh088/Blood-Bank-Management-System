/**
 * BBMS Donor Profile Script (donor-profile.js)
 * 
 * Handles loading and rendering the authenticated donor profile (GET /api/donors/profile)
 * and creating a donor profile if none exists (POST /api/donors/profile).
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
 * Format ISO date string into user-friendly localized date string (e.g. "15 May 1995")
 * 
 * @param {string} dateString 
 * @returns {string} Formatted date string
 */
function formatDate(dateString) {
    if (!dateString) return 'None';
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    return new Date(dateString).toLocaleDateString(undefined, options);
}

/**
 * Display a user feedback message in the specified UI container.
 * 
 * @param {HTMLElement} element - Message container element
 * @param {string} text - Message text
 * @param {string} type - Message status type ('success', 'error', 'info')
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
 * Fetch and display donor profile data from GET /api/donors/profile
 * 
 * @param {string} token - JWT authentication token
 */
async function fetchDonorProfile(token) {
    const loadingContainer = document.getElementById('loadingContainer');
    const profileDetailsContainer = document.getElementById('profileDetailsContainer');
    const createProfileContainer = document.getElementById('createProfileContainer');
    const errorContainer = document.getElementById('errorContainer');

    try {
        const response = await fetch(`${API_BASE_URL}/api/donors/profile`, {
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

        // Hide loading indicator
        if (loadingContainer) loadingContainer.style.display = 'none';

        if (response.status === 200 && data.data) {
            const profile = data.data;

            // Populate profile details in UI
            document.getElementById('profileFullName').textContent = profile.full_name || 'N/A';
            document.getElementById('profileEmail').textContent = profile.email || 'N/A';
            document.getElementById('profilePhone').textContent = profile.phone || 'N/A';
            document.getElementById('profileDonorId').textContent = profile.donor_id ? `#DON-${profile.donor_id}` : 'N/A';
            document.getElementById('profileBloodGroup').textContent = profile.blood_group || 'Not Set';
            document.getElementById('profileDOB').textContent = formatDate(profile.date_of_birth);
            document.getElementById('profileGender').textContent = profile.gender || 'N/A';
            document.getElementById('profileAddress').textContent = profile.address || 'N/A';
            document.getElementById('profileLastDonation').textContent = profile.last_donation_date ? formatDate(profile.last_donation_date) : 'None';
            document.getElementById('profileCreatedAt').textContent = formatDate(profile.created_at);

            // Render Eligibility Status Badge directly as returned by backend
            const eligibilityStatus = profile.eligibility_status || 'ELIGIBLE';
            const eligibilityEl = document.getElementById('profileEligibility');
            if (eligibilityEl) {
                eligibilityEl.innerHTML = `<span class="badge badge-${eligibilityStatus.toLowerCase()}">${eligibilityStatus}</span>`;
            }

            // Show profile details card, hide form and error containers
            if (profileDetailsContainer) profileDetailsContainer.style.display = 'block';
            if (createProfileContainer) createProfileContainer.style.display = 'none';
            if (errorContainer) errorContainer.style.display = 'none';

        } else if (response.status === 404) {
            // Profile does not exist yet for this donor user
            if (profileDetailsContainer) profileDetailsContainer.style.display = 'none';
            if (createProfileContainer) createProfileContainer.style.display = 'block';
            if (errorContainer) errorContainer.style.display = 'none';

        } else if (response.status === 403) {
            if (errorContainer) {
                errorContainer.textContent = 'Forbidden: Only donor accounts can access this profile page.';
                errorContainer.style.display = 'block';
            }
        } else {
            const errorMsg = data.message || 'Failed to retrieve donor profile.';
            if (errorContainer) {
                errorContainer.textContent = errorMsg;
                errorContainer.style.display = 'block';
            }
        }
    } catch (error) {
        console.error('Error fetching donor profile:', error);
        if (loadingContainer) loadingContainer.style.display = 'none';
        if (errorContainer) {
            errorContainer.textContent = 'Unable to connect to server. Please check if the backend is running.';
            errorContainer.style.display = 'block';
        }
    }
}

/**
 * Handle Donor Profile Creation Form Submission (POST /api/donors/profile)
 * 
 * @param {Event} event 
 * @param {string} token 
 */
async function handleCreateProfile(event, token) {
    event.preventDefault();

    const formMessage = document.getElementById('formMessage');
    const submitBtn = document.getElementById('submitBtn');

    // Extract form field values
    const bloodGroup = document.getElementById('blood_group').value.trim();
    const dateOfBirth = document.getElementById('date_of_birth').value.trim();
    const gender = document.getElementById('gender').value.trim();
    const address = document.getElementById('address').value.trim();

    // Validate presence of required fields according to backend specification
    if (!bloodGroup || !dateOfBirth || !gender || !address) {
        showMessage(formMessage, 'All fields (Blood Group, Date of Birth, Gender, Address) are required.', 'error');
        return;
    }

    showMessage(formMessage, 'Creating donor profile...', 'info');
    if (submitBtn) submitBtn.disabled = true;

    try {
        const response = await fetch(`${API_BASE_URL}/api/donors/profile`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                blood_group: bloodGroup,
                date_of_birth: dateOfBirth,
                gender: gender,
                address: address
            })
        });

        const data = await response.json();

        if (response.status === 201) {
            showMessage(formMessage, 'Donor profile created successfully! Loading your profile...', 'success');
            
            // Reload profile data after brief delay
            setTimeout(() => {
                fetchDonorProfile(token);
            }, 1000);
        } else if (response.status === 401) {
            handleUnauthorized();
        } else {
            const errorMessage = data.message || 'Failed to create donor profile.';
            showMessage(formMessage, errorMessage, 'error');
        }
    } catch (error) {
        console.error('Error creating donor profile:', error);
        showMessage(formMessage, 'Unable to connect to server. Please check if the backend is running.', 'error');
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

// Attach event listeners and run initialization when DOM is fully loaded
document.addEventListener('DOMContentLoaded', () => {
    // 1. Authenticated Page Guard: Verify token presence and DONOR role
    const token = localStorage.getItem('bbms_token');
    const role = localStorage.getItem('bbms_role');

    if (!token || role !== 'DONOR') {
        handleUnauthorized();
        return;
    }

    // 2. Attach Logout Event Listener
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            handleLogout();
        });
    }

    // 3. Attach Profile Creation Form Submission Listener
    const createProfileForm = document.getElementById('createProfileForm');
    if (createProfileForm) {
        createProfileForm.addEventListener('submit', (e) => handleCreateProfile(e, token));
    }

    // 4. Fetch initial donor profile
    fetchDonorProfile(token);
});
