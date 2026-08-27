/**
 * BBMS Donor Donations Script (donor-donations.js)
 * 
 * Handles loading and rendering authenticated donor verified donation history (GET /api/donations/my).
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
 * Format ISO date string into user-friendly localized date string (e.g. "27 Aug 2026")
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
 * Handle Logout Action
 */
function handleLogout() {
    localStorage.removeItem('bbms_token');
    localStorage.removeItem('bbms_user');
    localStorage.removeItem('bbms_role');
    window.location.href = '../login.html';
}

/**
 * Fetch and display verified donor donation records from GET /api/donations/my
 * 
 * @param {string} token - JWT authentication token
 */
async function fetchDonationHistory(token) {
    const loadingContainer = document.getElementById('loadingContainer');
    const donationsTableContainer = document.getElementById('donationsTableContainer');
    const tableBody = document.getElementById('donationsTableBody');
    const emptyStateContainer = document.getElementById('emptyStateContainer');
    const errorNoticeContainer = document.getElementById('errorNoticeContainer');

    try {
        const response = await fetch(`${API_BASE_URL}/api/donations/my`, {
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

        // Hide loading container
        if (loadingContainer) loadingContainer.style.display = 'none';

        if (response.status === 200 && Array.isArray(data.data)) {
            const donations = data.data;

            if (donations.length === 0) {
                // Show empty state
                if (donationsTableContainer) donationsTableContainer.style.display = 'none';
                if (emptyStateContainer) emptyStateContainer.style.display = 'block';
                if (errorNoticeContainer) errorNoticeContainer.style.display = 'none';
            } else {
                // Render donations table
                if (tableBody) {
                    tableBody.innerHTML = donations.map(item => `
                        <tr>
                            <td>#DON-${item.donation_id}</td>
                            <td><strong>${item.blood_group}</strong></td>
                            <td>${item.quantity} Unit(s)</td>
                            <td>${formatDate(item.donation_date)}</td>
                            <td><span class="badge badge-${(item.status || 'COMPLETED').toLowerCase()}">${item.status || 'COMPLETED'}</span></td>
                            <td>${formatDate(item.created_at)}</td>
                        </tr>
                    `).join('');
                }

                if (donationsTableContainer) donationsTableContainer.style.display = 'block';
                if (emptyStateContainer) emptyStateContainer.style.display = 'none';
                if (errorNoticeContainer) errorNoticeContainer.style.display = 'none';
            }

        } else if (response.status === 404) {
            // Donor profile does not exist yet
            if (donationsTableContainer) donationsTableContainer.style.display = 'none';
            if (emptyStateContainer) emptyStateContainer.style.display = 'none';
            if (errorNoticeContainer) {
                errorNoticeContainer.textContent = 'Donor profile not found. Please complete your donor profile first before viewing donation history.';
                errorNoticeContainer.style.display = 'block';
            }
        } else {
            const errorMsg = data.message || 'Failed to retrieve donation history.';
            if (errorNoticeContainer) {
                errorNoticeContainer.textContent = errorMsg;
                errorNoticeContainer.style.display = 'block';
            }
        }
    } catch (error) {
        console.error('Error fetching donation history:', error);
        if (loadingContainer) loadingContainer.style.display = 'none';
        if (errorNoticeContainer) {
            errorNoticeContainer.textContent = 'Unable to connect to server. Please check if the backend is running.';
            errorNoticeContainer.style.display = 'block';
        }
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

    // 3. Fetch initial verified donation history
    fetchDonationHistory(token);
});
