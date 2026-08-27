/**
 * BBMS Hospital Dashboard Script (hospital.js)
 * 
 * Handles authenticated hospital profile summary (GET /api/hospitals/profile),
 * blood requests summary (GET /api/blood-requests),
 * and blood inventory view (GET /api/inventory).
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
 * Fetch and render Hospital Profile Summary
 * 
 * @param {string} token 
 */
async function fetchHospitalProfileSummary(token) {
    const bannerName = document.getElementById('hospitalNameBanner');
    const profileSummaryContainer = document.getElementById('profileSummaryContainer');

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

        if (response.status === 200 && data.data) {
            const h = data.data;

            if (bannerName) bannerName.textContent = h.hospital_name || 'Hospital Admin';

            if (profileSummaryContainer) {
                profileSummaryContainer.innerHTML = `
                    <div class="detail-item">
                        <label>Hospital Name</label>
                        <span>${h.hospital_name}</span>
                    </div>
                    <div class="detail-item">
                        <label>License Number</label>
                        <span>${h.license_number}</span>
                    </div>
                    <div class="detail-item">
                        <label>City / Location</label>
                        <span>${h.city}</span>
                    </div>
                    <div class="detail-item">
                        <label>Contact Phone</label>
                        <span>${h.phone || 'N/A'}</span>
                    </div>
                `;
            }
        } else if (response.status === 404) {
            if (bannerName) bannerName.textContent = 'Hospital Admin';
            if (profileSummaryContainer) {
                profileSummaryContainer.innerHTML = `
                    <div class="warning-notice" style="grid-column: 1 / -1; margin-bottom: 0;">
                        Hospital profile not found. Please navigate to the Profile page to complete your initial registration setup.
                    </div>
                `;
            }
        }
    } catch (error) {
        console.error('Error fetching hospital profile:', error);
    }
}

/**
 * Fetch and render Hospital Blood Requests
 * 
 * @param {string} token 
 */
async function fetchBloodRequestsSummary(token) {
    const loadingRequests = document.getElementById('loadingRequests');
    const requestsTableContainer = document.getElementById('requestsTableContainer');
    const requestsTableBody = document.getElementById('requestsTableBody');
    const emptyRequestsState = document.getElementById('emptyRequestsState');
    const totalRequestsStat = document.getElementById('totalRequestsStat');
    const pendingRequestsStat = document.getElementById('pendingRequestsStat');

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

        if (loadingRequests) loadingRequests.style.display = 'none';

        if (response.status === 200 && Array.isArray(data.data)) {
            const requests = data.data;

            if (totalRequestsStat) totalRequestsStat.textContent = requests.length;
            if (pendingRequestsStat) {
                const pendingCount = requests.filter(r => r.status === 'PENDING').length;
                pendingRequestsStat.textContent = pendingCount;
            }

            if (requests.length === 0) {
                if (requestsTableContainer) requestsTableContainer.style.display = 'none';
                if (emptyRequestsState) emptyRequestsState.style.display = 'block';
            } else {
                if (requestsTableBody) {
                    requestsTableBody.innerHTML = requests.map(req => {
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

                if (requestsTableContainer) requestsTableContainer.style.display = 'block';
                if (emptyRequestsState) emptyRequestsState.style.display = 'none';
            }
        }
    } catch (error) {
        console.error('Error fetching blood requests:', error);
        if (loadingRequests) loadingRequests.style.display = 'none';
    }
}

/**
 * Fetch and render Blood Inventory Overview
 * 
 * @param {string} token 
 */
async function fetchBloodInventorySummary(token) {
    const loadingInventory = document.getElementById('loadingInventory');
    const inventoryTableContainer = document.getElementById('inventoryTableContainer');
    const inventoryTableBody = document.getElementById('inventoryTableBody');
    const emptyInventoryState = document.getElementById('emptyInventoryState');
    const totalUnitsStat = document.getElementById('totalUnitsStat');

    try {
        const response = await fetch(`${API_BASE_URL}/api/inventory`, {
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

        if (loadingInventory) loadingInventory.style.display = 'none';

        if (response.status === 200 && Array.isArray(data.data)) {
            const inventory = data.data;

            const totalUnits = inventory.reduce((sum, item) => sum + (parseInt(item.units_available, 10) || 0), 0);
            if (totalUnitsStat) totalUnitsStat.textContent = `${totalUnits} Units`;

            if (inventory.length === 0) {
                if (inventoryTableContainer) inventoryTableContainer.style.display = 'none';
                if (emptyInventoryState) emptyInventoryState.style.display = 'block';
            } else {
                if (inventoryTableBody) {
                    inventoryTableBody.innerHTML = inventory.map(item => `
                        <tr>
                            <td><strong>${item.blood_group}</strong></td>
                            <td>${item.units_available} Unit(s)</td>
                            <td>${formatDate(item.last_updated)}</td>
                        </tr>
                    `).join('');
                }

                if (inventoryTableContainer) inventoryTableContainer.style.display = 'block';
                if (emptyInventoryState) emptyInventoryState.style.display = 'none';
            }
        }
    } catch (error) {
        console.error('Error fetching blood inventory:', error);
        if (loadingInventory) loadingInventory.style.display = 'none';
    }
}

// Attach event listeners and initialize dashboard on DOMContentLoaded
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

    // 3. Fetch all dashboard data from backend
    fetchHospitalProfileSummary(token);
    fetchBloodRequestsSummary(token);
    fetchBloodInventorySummary(token);
});
