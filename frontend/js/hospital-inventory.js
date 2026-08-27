/**
 * BBMS Hospital Blood Inventory Script (hospital-inventory.js)
 * 
 * Handles fetching complete blood inventory (GET /api/inventory)
 * and filtering inventory by specific blood group (GET /api/inventory/:blood_group).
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
    const options = { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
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
 * Fetch and display complete blood inventory from GET /api/inventory
 * 
 * @param {string} token - JWT authentication token
 */
async function fetchFullInventory(token) {
    const loadingContainer = document.getElementById('loadingContainer');
    const tableContainer = document.getElementById('inventoryTableContainer');
    const tableBody = document.getElementById('inventoryTableBody');
    const emptyStateContainer = document.getElementById('emptyStateContainer');
    const errorNoticeContainer = document.getElementById('errorNoticeContainer');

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

        // Hide loading state
        if (loadingContainer) loadingContainer.style.display = 'none';

        if (response.status === 200 && Array.isArray(data.data)) {
            const inventory = data.data;

            if (inventory.length === 0) {
                if (tableContainer) tableContainer.style.display = 'none';
                if (emptyStateContainer) emptyStateContainer.style.display = 'block';
                if (errorNoticeContainer) errorNoticeContainer.style.display = 'none';
            } else {
                if (tableBody) {
                    tableBody.innerHTML = inventory.map(item => `
                        <tr>
                            <td><strong>${item.blood_group}</strong></td>
                            <td>${item.units_available} Unit(s)</td>
                            <td>${formatDate(item.last_updated)}</td>
                        </tr>
                    `).join('');
                }

                if (tableContainer) tableContainer.style.display = 'block';
                if (emptyStateContainer) emptyStateContainer.style.display = 'none';
                if (errorNoticeContainer) errorNoticeContainer.style.display = 'none';
            }
        } else {
            const errorMsg = data.message || 'Failed to retrieve blood inventory.';
            if (errorNoticeContainer) {
                errorNoticeContainer.textContent = errorMsg;
                errorNoticeContainer.style.display = 'block';
            }
        }
    } catch (error) {
        console.error('Error fetching blood inventory:', error);
        if (loadingContainer) loadingContainer.style.display = 'none';
        if (errorNoticeContainer) {
            errorNoticeContainer.textContent = 'Unable to connect to server. Please check if backend is running.';
            errorNoticeContainer.style.display = 'block';
        }
    }
}

/**
 * Fetch and display inventory for a specific blood group from GET /api/inventory/:blood_group
 * 
 * @param {string} token - JWT authentication token
 * @param {string} bloodGroup - Blood group parameter (e.g. 'A+', 'O-')
 */
async function fetchInventoryByBloodGroup(token, bloodGroup) {
    const loadingContainer = document.getElementById('loadingContainer');
    const tableContainer = document.getElementById('inventoryTableContainer');
    const tableBody = document.getElementById('inventoryTableBody');
    const emptyStateContainer = document.getElementById('emptyStateContainer');
    const errorNoticeContainer = document.getElementById('errorNoticeContainer');

    // Show loading state
    if (loadingContainer) loadingContainer.style.display = 'block';
    if (tableContainer) tableContainer.style.display = 'none';
    if (emptyStateContainer) emptyStateContainer.style.display = 'none';
    if (errorNoticeContainer) errorNoticeContainer.style.display = 'none';

    try {
        const encodedBloodGroup = encodeURIComponent(bloodGroup);
        const response = await fetch(`${API_BASE_URL}/api/inventory/${encodedBloodGroup}`, {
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

        if (response.status === 200 && data.data) {
            const item = data.data;

            if (tableBody) {
                tableBody.innerHTML = `
                    <tr>
                        <td><strong>${item.blood_group}</strong></td>
                        <td>${item.units_available} Unit(s)</td>
                        <td>${formatDate(item.last_updated)}</td>
                    </tr>
                `;
            }

            if (tableContainer) tableContainer.style.display = 'block';
            if (emptyStateContainer) emptyStateContainer.style.display = 'none';
            if (errorNoticeContainer) errorNoticeContainer.style.display = 'none';

        } else if (response.status === 404) {
            if (tableContainer) tableContainer.style.display = 'none';
            if (emptyStateContainer) emptyStateContainer.style.display = 'none';
            if (errorNoticeContainer) {
                errorNoticeContainer.textContent = `Inventory for blood group "${bloodGroup}" not found.`;
                errorNoticeContainer.style.display = 'block';
            }
        } else {
            const errorMsg = data.message || `Failed to retrieve inventory for blood group ${bloodGroup}.`;
            if (errorNoticeContainer) {
                errorNoticeContainer.textContent = errorMsg;
                errorNoticeContainer.style.display = 'block';
            }
        }
    } catch (error) {
        console.error(`Error fetching inventory for blood group ${bloodGroup}:`, error);
        if (loadingContainer) loadingContainer.style.display = 'none';
        if (errorNoticeContainer) {
            errorNoticeContainer.textContent = 'Unable to connect to server. Please check if backend is running.';
            errorNoticeContainer.style.display = 'block';
        }
    }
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
 * Handle Record Inventory Transaction Form Submission (POST /api/inventory/transactions)
 * 
 * @param {Event} event 
 * @param {string} token 
 */
async function handleRecordTransaction(event, token) {
    event.preventDefault();

    const formMessage = document.getElementById('txFormMessage');
    const submitBtn = document.getElementById('txSubmitBtn');

    // Extract form field values
    const transactionType = document.getElementById('transaction_type').value.trim();
    const bloodGroup = document.getElementById('tx_blood_group').value.trim();
    const unitsVal = document.getElementById('units').value.trim();

    const parsedUnits = parseInt(unitsVal, 10);

    // Validate inputs according to backend parameters
    if (!transactionType || !['DONATION', 'REQUEST'].includes(transactionType)) {
        showMessage(formMessage, 'Please select a valid Transaction Type (DONATION or REQUEST).', 'error');
        return;
    }

    if (!bloodGroup) {
        showMessage(formMessage, 'Please select a valid Blood Group.', 'error');
        return;
    }

    if (!unitsVal || isNaN(parsedUnits) || parsedUnits <= 0) {
        showMessage(formMessage, 'Please enter a valid positive integer for Units.', 'error');
        return;
    }

    showMessage(formMessage, 'Recording transaction...', 'info');
    if (submitBtn) submitBtn.disabled = true;

    try {
        const response = await fetch(`${API_BASE_URL}/api/inventory/transactions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                blood_group: bloodGroup,
                transaction_type: transactionType,
                quantity: parsedUnits
            })
        });

        const data = await response.json();

        if (response.status === 201 || response.status === 200) {
            const successMsg = data.message || 'Inventory transaction recorded successfully!';
            showMessage(formMessage, successMsg, 'success');
            event.target.reset();

            // Auto-refresh inventory data from backend truth
            const bloodGroupSelect = document.getElementById('bloodGroupSelect');
            const activeFilter = bloodGroupSelect ? bloodGroupSelect.value : '';

            if (activeFilter) {
                fetchInventoryByBloodGroup(token, activeFilter);
            } else {
                fetchFullInventory(token);
            }

        } else if (response.status === 401) {
            handleUnauthorized();
        } else if (response.status === 409 || response.status === 400) {
            // Handle insufficient inventory (409 Conflict) or validation errors (400 Bad Request) from backend
            const errorMsg = data.message || 'Transaction failed. Please check input parameters.';
            showMessage(formMessage, errorMsg, 'error');
        } else {
            const errorMsg = data.message || 'Failed to record inventory transaction.';
            showMessage(formMessage, errorMsg, 'error');
        }
    } catch (error) {
        console.error('Error recording inventory transaction:', error);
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

    // 3. Attach Blood Group Filter Selector Listener
    const bloodGroupSelect = document.getElementById('bloodGroupSelect');
    if (bloodGroupSelect) {
        bloodGroupSelect.addEventListener('change', (e) => {
            const selectedGroup = e.target.value;
            if (!selectedGroup) {
                fetchFullInventory(token);
            } else {
                fetchInventoryByBloodGroup(token, selectedGroup);
            }
        });
    }

    // 4. Attach Reset / Show All Link Listener
    const resetFilterBtn = document.getElementById('resetFilterBtn');
    if (resetFilterBtn) {
        resetFilterBtn.addEventListener('click', (e) => {
            e.preventDefault();
            if (bloodGroupSelect) bloodGroupSelect.value = '';
            fetchFullInventory(token);
        });
    }

    // 5. Attach Record Inventory Transaction Form Listener
    const transactionForm = document.getElementById('transactionForm');
    if (transactionForm) {
        transactionForm.addEventListener('submit', (e) => handleRecordTransaction(e, token));
    }

    // 6. Fetch initial complete blood inventory
    fetchFullInventory(token);
});
