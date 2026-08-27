/**
 * BBMS Hospital Blood Requests Script (hospital-blood-requests.js)
 * 
 * Handles fetching hospital blood requests (GET /api/blood-requests)
 * and submitting new blood requests (POST /api/blood-requests).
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
 * Fetch and display blood requests from GET /api/blood-requests
 * 
 * @param {string} token - JWT authentication token
 */
async function fetchBloodRequests(token) {
    const loadingContainer = document.getElementById('loadingContainer');
    const tableContainer = document.getElementById('requestsTableContainer');
    const tableBody = document.getElementById('requestsTableBody');
    const emptyStateContainer = document.getElementById('emptyStateContainer');
    const errorNoticeContainer = document.getElementById('errorNoticeContainer');
    const totalRequestsBadge = document.getElementById('totalRequestsBadge');

    try {
        const response = await fetch(`${API_BASE_URL}/api/blood-requests`, {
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
        if (loadingContainer) loadingContainer.style.display = 'none';

        if (response.status === 200 && Array.isArray(data.data)) {
            const requests = data.data;

            if (totalRequestsBadge) {
                totalRequestsBadge.textContent = `${requests.length} Total Requests`;
            }

            if (requests.length === 0) {
                if (tableContainer) tableContainer.style.display = 'none';
                if (emptyStateContainer) emptyStateContainer.style.display = 'block';
                if (errorNoticeContainer) errorNoticeContainer.style.display = 'none';
            } else {
                if (tableBody) {
                    tableBody.innerHTML = requests.map(req => {
                        const urgencyClass = (req.urgency || 'NORMAL').toLowerCase();
                        const statusClass = (req.status || 'PENDING').toLowerCase();

                        return `
                            <tr>
                                <td>#REQ-${req.request_id}</td>
                                <td><strong>${req.blood_group}</strong></td>
                                <td>${req.quantity_requested} Unit(s)</td>
                                <td><span class="badge badge-${urgencyClass}">${req.urgency || 'NORMAL'}</span></td>
                                <td><span class="badge badge-${statusClass}">${req.status || 'PENDING'}</span></td>
                                <td>${formatDate(req.request_date)}</td>
                            </tr>
                        `;
                    }).join('');
                }

                if (tableContainer) tableContainer.style.display = 'block';
                if (emptyStateContainer) emptyStateContainer.style.display = 'none';
                if (errorNoticeContainer) errorNoticeContainer.style.display = 'none';
            }
        } else if (response.status === 404) {
            if (tableContainer) tableContainer.style.display = 'none';
            if (emptyStateContainer) emptyStateContainer.style.display = 'none';
            if (errorNoticeContainer) {
                errorNoticeContainer.textContent = 'Hospital profile not found. Please create a hospital profile first before managing blood requests.';
                errorNoticeContainer.style.display = 'block';
            }
        } else {
            const errorMsg = data.message || 'Failed to retrieve blood requests.';
            if (errorNoticeContainer) {
                errorNoticeContainer.textContent = errorMsg;
                errorNoticeContainer.style.display = 'block';
            }
        }
    } catch (error) {
        console.error('Error fetching blood requests:', error);
        if (loadingContainer) loadingContainer.style.display = 'none';
        if (errorNoticeContainer) {
            errorNoticeContainer.textContent = 'Unable to connect to server. Please check if backend is running.';
            errorNoticeContainer.style.display = 'block';
        }
    }
}

/**
 * Handle Submit New Blood Request Form (POST /api/blood-requests)
 * 
 * @param {Event} event 
 * @param {string} token 
 */
async function handleCreateBloodRequest(event, token) {
    event.preventDefault();

    const formMessage = document.getElementById('formMessage');
    const submitBtn = document.getElementById('submitBtn');

    // Extract form field values
    const bloodGroup = document.getElementById('blood_group').value.trim();
    const quantityVal = document.getElementById('quantity_requested').value.trim();
    const urgency = document.getElementById('urgency').value.trim();

    const parsedQuantity = parseInt(quantityVal, 10);

    // Validate inputs matching backend rules
    if (!bloodGroup) {
        showMessage(formMessage, 'Blood Group is required.', 'error');
        return;
    }

    if (isNaN(parsedQuantity) || parsedQuantity <= 0) {
        showMessage(formMessage, 'Quantity Requested must be a positive integer.', 'error');
        return;
    }

    showMessage(formMessage, 'Submitting blood request...', 'info');
    if (submitBtn) submitBtn.disabled = true;

    try {
        const response = await fetch(`${API_BASE_URL}/api/blood-requests`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                blood_group: bloodGroup,
                quantity_requested: parsedQuantity,
                urgency: urgency
            })
        });

        const data = await response.json();

        if (response.status === 201) {
            showMessage(formMessage, 'Blood request submitted successfully!', 'success');
            event.target.reset();

            // Refresh table in real-time
            setTimeout(() => {
                fetchBloodRequests(token);
            }, 1000);

        } else if (response.status === 401) {
            handleUnauthorized();
        } else {
            const errorMessage = data.message || 'Failed to submit blood request.';
            showMessage(formMessage, errorMessage, 'error');
        }
    } catch (error) {
        console.error('Error submitting blood request:', error);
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

    // 3. Attach Create Blood Request Form Listener
    const createBloodRequestForm = document.getElementById('createBloodRequestForm');
    if (createBloodRequestForm) {
        createBloodRequestForm.addEventListener('submit', (e) => handleCreateBloodRequest(e, token));
    }

    // 4. Fetch initial blood requests
    fetchBloodRequests(token);
});
