/**
 * BBMS Admin Blood Requests Script (admin-blood-requests.js)
 * 
 * Fetches all system blood requests (GET /api/blood-requests) for ADMIN role,
 * provides client-side filtering by Blood Group, Urgency, and Status,
 * and handles Admin approval/rejection (PUT /api/blood-requests/:id/status).
 */

const API_BASE_URL = 'http://localhost:5000';
let allRequestsData = [];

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

function handleLogout() {
    localStorage.removeItem('bbms_token');
    localStorage.removeItem('bbms_user');
    localStorage.removeItem('bbms_role');
    window.location.href = '../login.html';
}

function renderRequestsTable() {
    const tableBody = document.getElementById('requestsTableBody');
    const tableContainer = document.getElementById('requestsTableContainer');
    const emptyStateContainer = document.getElementById('emptyStateContainer');
    const totalBadge = document.getElementById('totalRequestsBadge');

    const bloodGroupFilter = document.getElementById('filterBloodGroup').value;
    const urgencyFilter = document.getElementById('filterUrgency').value;
    const statusFilter = document.getElementById('filterStatus').value;

    const filtered = allRequestsData.filter(item => {
        if (bloodGroupFilter && item.blood_group !== bloodGroupFilter) return false;
        if (urgencyFilter && item.urgency !== urgencyFilter) return false;
        if (statusFilter && item.status !== statusFilter) return false;
        return true;
    });

    if (totalBadge) {
        totalBadge.textContent = `${filtered.length} Request(s) Displayed`;
    }

    if (filtered.length === 0) {
        if (tableContainer) tableContainer.style.display = 'none';
        if (emptyStateContainer) emptyStateContainer.style.display = 'block';
    } else {
        if (tableBody) {
            tableBody.innerHTML = filtered.map(r => {
                let actionHtml = '';
                if (r.status === 'PENDING') {
                    actionHtml = `
                        <button onclick="processBloodRequest(${r.request_id}, 'APPROVED', '${r.blood_group}', ${r.quantity_requested})" class="btn-filter" style="background: #10b981; color: #fff; border: none; padding: 4px 12px; font-size: 12px; font-weight: 600; margin-right: 4px; border-radius: 4px;">Approve</button>
                        <button onclick="processBloodRequest(${r.request_id}, 'REJECTED', '${r.blood_group}', ${r.quantity_requested})" class="btn-filter" style="background: #ef4444; color: #fff; border: none; padding: 4px 12px; font-size: 12px; font-weight: 600; border-radius: 4px;">Reject</button>
                    `;
                } else if (r.status === 'APPROVED') {
                    actionHtml = `<span style="font-size: 12px; color: #10b981; font-weight: 600;">Approved</span>`;
                } else if (r.status === 'REJECTED') {
                    actionHtml = `<span style="font-size: 12px; color: #ef4444; font-weight: 600;">Rejected</span>`;
                } else {
                    actionHtml = `<span style="font-size: 12px; color: #64748b;">${r.status}</span>`;
                }

                return `
                    <tr>
                        <td>#REQ-${r.request_id}</td>
                        <td>
                            <strong>${r.hospital_name || 'Hospital'}</strong><br>
                            <small style="color: #666;">${r.city || ''} ${r.hospital_phone ? '| Ph: ' + r.hospital_phone : ''}</small>
                        </td>
                        <td><strong>${r.blood_group}</strong></td>
                        <td>${r.quantity_requested} Unit(s)</td>
                        <td><span class="badge-admin badge-${(r.urgency || 'NORMAL').toLowerCase()}">${r.urgency}</span></td>
                        <td><span class="badge-admin badge-${(r.status || 'PENDING').toLowerCase()}">${r.status}</span></td>
                        <td>${formatDate(r.request_date)}</td>
                        <td>${actionHtml}</td>
                    </tr>
                `;
            }).join('');
        }
        if (tableContainer) tableContainer.style.display = 'block';
        if (emptyStateContainer) emptyStateContainer.style.display = 'none';
    }
}

async function fetchAllBloodRequests(token) {
    const loadingContainer = document.getElementById('loadingContainer');
    const errorNoticeContainer = document.getElementById('errorNoticeContainer');

    try {
        const response = await fetch(`${API_BASE_URL}/api/blood-requests`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (response.status === 401) return handleUnauthorized();

        const data = await response.json();

        if (loadingContainer) loadingContainer.style.display = 'none';

        if (response.status === 200 && Array.isArray(data.data)) {
            allRequestsData = data.data;
            renderRequestsTable();
        } else {
            if (errorNoticeContainer) {
                errorNoticeContainer.textContent = data.message || 'Failed to retrieve blood requests.';
                errorNoticeContainer.style.display = 'block';
            }
        }
    } catch (error) {
        console.error('Error fetching blood requests:', error);
        if (loadingContainer) loadingContainer.style.display = 'none';
        if (errorNoticeContainer) {
            errorNoticeContainer.textContent = 'Unable to connect to server.';
            errorNoticeContainer.style.display = 'block';
        }
    }
}

async function processBloodRequest(requestId, actionStatus, bloodGroup, quantity) {
    const token = localStorage.getItem('bbms_token');
    if (!token) return handleUnauthorized();

    const promptMessage = actionStatus === 'APPROVED'
        ? `Approve this blood request? This will deduct ${quantity} unit(s) of ${bloodGroup} from inventory.`
        : `Reject this blood request?`;

    if (!confirm(promptMessage)) return;

    try {
        const response = await fetch(`${API_BASE_URL}/api/blood-requests/${requestId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ status: actionStatus })
        });

        const data = await response.json();

        if (response.status === 200) {
            alert(data.message || `Blood request ${actionStatus.toLowerCase()} successfully.`);
            fetchAllBloodRequests(token);
        } else if (response.status === 401) {
            handleUnauthorized();
        } else if (response.status === 409 || response.status === 400 || response.status === 403) {
            alert(data.message || `Failed to process blood request.`);
            fetchAllBloodRequests(token);
        } else {
            alert(data.message || 'An error occurred while updating request status.');
        }
    } catch (error) {
        console.error('Error processing blood request:', error);
        alert('Unable to connect to server.');
    }
}

window.processBloodRequest = processBloodRequest;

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

    ['filterBloodGroup', 'filterUrgency', 'filterStatus'].forEach(id => {
        const select = document.getElementById(id);
        if (select) select.addEventListener('change', renderRequestsTable);
    });

    fetchAllBloodRequests(token);
});
