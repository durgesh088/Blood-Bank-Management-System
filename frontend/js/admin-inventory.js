/**
 * BBMS Admin Blood Inventory Script (admin-inventory.js)
 * 
 * Handles fetching inventory (GET /api/inventory & GET /api/inventory/:blood_group)
 * and recording inventory transactions (POST /api/inventory/transactions) for ADMIN role.
 */

const API_BASE_URL = 'http://localhost:5000';

function handleUnauthorized() {
    console.warn('Authentication token invalid or not ADMIN. Redirecting to login.');
    localStorage.removeItem('bbms_token');
    localStorage.removeItem('bbms_user');
    localStorage.removeItem('bbms_role');
    window.location.href = '../login.html';
}

function formatDate(dateString) {
    if (!dateString) return 'N/A';
    const options = { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
    return new Date(dateString).toLocaleDateString(undefined, options);
}

function showMessage(element, text, type) {
    if (!element) return;
    element.textContent = text;
    element.className = 'form-message';
    if (type) element.classList.add(type);
}

function handleLogout() {
    localStorage.removeItem('bbms_token');
    localStorage.removeItem('bbms_user');
    localStorage.removeItem('bbms_role');
    window.location.href = '../login.html';
}

async function fetchFullInventory(token) {
    const loadingContainer = document.getElementById('loadingContainer');
    const tableContainer = document.getElementById('inventoryTableContainer');
    const tableBody = document.getElementById('inventoryTableBody');
    const emptyStateContainer = document.getElementById('emptyStateContainer');
    const errorNoticeContainer = document.getElementById('errorNoticeContainer');

    try {
        const response = await fetch(`${API_BASE_URL}/api/inventory`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.status === 401) return handleUnauthorized();

        const data = await response.json();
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
            if (errorNoticeContainer) {
                errorNoticeContainer.textContent = data.message || 'Failed to retrieve inventory.';
                errorNoticeContainer.style.display = 'block';
            }
        }
    } catch (error) {
        console.error('Error fetching inventory:', error);
        if (loadingContainer) loadingContainer.style.display = 'none';
        if (errorNoticeContainer) {
            errorNoticeContainer.textContent = 'Unable to connect to server.';
            errorNoticeContainer.style.display = 'block';
        }
    }
}

async function fetchInventoryByBloodGroup(token, bloodGroup) {
    const loadingContainer = document.getElementById('loadingContainer');
    const tableContainer = document.getElementById('inventoryTableContainer');
    const tableBody = document.getElementById('inventoryTableBody');
    const emptyStateContainer = document.getElementById('emptyStateContainer');
    const errorNoticeContainer = document.getElementById('errorNoticeContainer');

    if (loadingContainer) loadingContainer.style.display = 'block';
    if (tableContainer) tableContainer.style.display = 'none';
    if (emptyStateContainer) emptyStateContainer.style.display = 'none';
    if (errorNoticeContainer) errorNoticeContainer.style.display = 'none';

    try {
        const encoded = encodeURIComponent(bloodGroup);
        const response = await fetch(`${API_BASE_URL}/api/inventory/${encoded}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.status === 401) return handleUnauthorized();

        const data = await response.json();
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
            if (errorNoticeContainer) {
                errorNoticeContainer.textContent = `Inventory for blood group "${bloodGroup}" not found.`;
                errorNoticeContainer.style.display = 'block';
            }
        } else {
            if (errorNoticeContainer) {
                errorNoticeContainer.textContent = data.message || 'Failed to retrieve blood group inventory.';
                errorNoticeContainer.style.display = 'block';
            }
        }
    } catch (error) {
        console.error('Error fetching blood group inventory:', error);
        if (loadingContainer) loadingContainer.style.display = 'none';
        if (errorNoticeContainer) {
            errorNoticeContainer.textContent = 'Unable to connect to server.';
            errorNoticeContainer.style.display = 'block';
        }
    }
}

async function handleRecordTransaction(event, token) {
    event.preventDefault();

    const formMessage = document.getElementById('txFormMessage');
    const submitBtn = document.getElementById('txSubmitBtn');

    const transactionType = document.getElementById('transaction_type').value.trim();
    const bloodGroup = document.getElementById('tx_blood_group').value.trim();
    const unitsVal = document.getElementById('units').value.trim();
    const parsedUnits = parseInt(unitsVal, 10);

    if (!transactionType || !['DONATION', 'REQUEST'].includes(transactionType)) {
        showMessage(formMessage, 'Please select a valid Transaction Type.', 'error');
        return;
    }

    if (!bloodGroup) {
        showMessage(formMessage, 'Please select a valid Blood Group.', 'error');
        return;
    }

    if (!unitsVal || isNaN(parsedUnits) || parsedUnits <= 0) {
        showMessage(formMessage, 'Please enter a valid positive integer for Quantity.', 'error');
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
            showMessage(formMessage, data.message || 'Transaction recorded successfully!', 'success');
            event.target.reset();

            const bloodGroupSelect = document.getElementById('bloodGroupSelect');
            const activeFilter = bloodGroupSelect ? bloodGroupSelect.value : '';
            if (activeFilter) {
                fetchInventoryByBloodGroup(token, activeFilter);
            } else {
                fetchFullInventory(token);
            }
        } else if (response.status === 401) {
            handleUnauthorized();
        } else {
            showMessage(formMessage, data.message || 'Transaction failed.', 'error');
        }
    } catch (error) {
        console.error('Error recording transaction:', error);
        showMessage(formMessage, 'Unable to connect to server.', 'error');
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const token = localStorage.getItem('bbms_token');
    const role = localStorage.getItem('bbms_role');

    if (!token || role !== 'ADMIN') return handleUnauthorized();

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            handleLogout();
        });
    }

    const bloodGroupSelect = document.getElementById('bloodGroupSelect');
    if (bloodGroupSelect) {
        bloodGroupSelect.addEventListener('change', (e) => {
            const val = e.target.value;
            if (!val) fetchFullInventory(token);
            else fetchInventoryByBloodGroup(token, val);
        });
    }

    const resetFilterBtn = document.getElementById('resetFilterBtn');
    if (resetFilterBtn) {
        resetFilterBtn.addEventListener('click', (e) => {
            e.preventDefault();
            if (bloodGroupSelect) bloodGroupSelect.value = '';
            fetchFullInventory(token);
        });
    }

    const transactionForm = document.getElementById('transactionForm');
    if (transactionForm) {
        transactionForm.addEventListener('submit', (e) => handleRecordTransaction(e, token));
    }

    fetchFullInventory(token);
});
