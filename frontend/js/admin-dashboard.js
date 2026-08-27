/**
 * BBMS Admin Dashboard Script (admin-dashboard.js)
 * 
 * Fetches real system-wide metrics across blood requests, inventory,
 * appointments, campaigns, and notifications using Promise.all.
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
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    return new Date(dateString).toLocaleDateString(undefined, options);
}

function handleLogout() {
    localStorage.removeItem('bbms_token');
    localStorage.removeItem('bbms_user');
    localStorage.removeItem('bbms_role');
    window.location.href = '../login.html';
}

async function loadAdminDashboard(token) {
    const totalRequestsVal = document.getElementById('totalRequestsVal');
    const pendingRequestsVal = document.getElementById('pendingRequestsVal');
    const totalInventoryVal = document.getElementById('totalInventoryVal');
    const totalAppointmentsVal = document.getElementById('totalAppointmentsVal');
    const upcomingCampaignsVal = document.getElementById('upcomingCampaignsVal');
    const unreadNotificationsVal = document.getElementById('unreadNotificationsVal');

    const recentRequestsBody = document.getElementById('recentRequestsBody');
    const inventoryOverviewBody = document.getElementById('inventoryOverviewBody');

    // Fetch metrics in parallel using Promise.allSettled
    const [requestsRes, inventoryRes, appointmentsRes, campaignsRes, notificationsRes] = await Promise.allSettled([
        fetch(`${API_BASE_URL}/api/blood-requests`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_BASE_URL}/api/inventory`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_BASE_URL}/api/appointments`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_BASE_URL}/api/campaigns`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_BASE_URL}/api/notifications/unread`, { headers: { 'Authorization': `Bearer ${token}` } })
    ]);

    // 1. Process Blood Requests
    if (requestsRes.status === 'fulfilled' && requestsRes.value.status === 200) {
        const data = await requestsRes.value.json();
        if (Array.isArray(data.data)) {
            const requests = data.data;
            if (totalRequestsVal) totalRequestsVal.textContent = requests.length;
            const pendingCount = requests.filter(r => r.status === 'PENDING').length;
            if (pendingRequestsVal) pendingRequestsVal.textContent = pendingCount;

            if (recentRequestsBody) {
                recentRequestsBody.innerHTML = requests.slice(0, 5).map(r => `
                    <tr>
                        <td>#REQ-${r.request_id}</td>
                        <td><strong>${r.hospital_name || 'Hospital'}</strong></td>
                        <td><strong>${r.blood_group}</strong></td>
                        <td>${r.quantity_requested} Unit(s)</td>
                        <td><span class="badge-admin badge-${(r.urgency || 'NORMAL').toLowerCase()}">${r.urgency}</span></td>
                        <td><span class="badge-admin badge-${(r.status || 'PENDING').toLowerCase()}">${r.status}</span></td>
                    </tr>
                `).join('');
            }
        }
    } else if (requestsRes.status === 'fulfilled' && requestsRes.value.status === 401) {
        return handleUnauthorized();
    }

    // 2. Process Blood Inventory
    if (inventoryRes.status === 'fulfilled' && inventoryRes.value.status === 200) {
        const data = await inventoryRes.value.json();
        if (Array.isArray(data.data)) {
            const inventory = data.data;
            const totalUnits = inventory.reduce((sum, item) => sum + (item.units_available || 0), 0);
            if (totalInventoryVal) totalInventoryVal.textContent = `${totalUnits} Units`;

            if (inventoryOverviewBody) {
                inventoryOverviewBody.innerHTML = inventory.map(item => `
                    <tr>
                        <td><strong>${item.blood_group}</strong></td>
                        <td>${item.units_available} Unit(s)</td>
                        <td>${formatDate(item.last_updated)}</td>
                    </tr>
                `).join('');
            }
        }
    }

    // 3. Process Appointments
    if (appointmentsRes.status === 'fulfilled' && appointmentsRes.value.status === 200) {
        const data = await appointmentsRes.value.json();
        if (Array.isArray(data.data)) {
            if (totalAppointmentsVal) totalAppointmentsVal.textContent = data.data.length;
        }
    }

    // 4. Process Campaigns
    if (campaignsRes.status === 'fulfilled' && campaignsRes.value.status === 200) {
        const data = await campaignsRes.value.json();
        if (Array.isArray(data.data)) {
            const upcomingCount = data.data.filter(c => c.status === 'UPCOMING').length;
            if (upcomingCampaignsVal) upcomingCampaignsVal.textContent = upcomingCount;
        }
    }

    // 5. Process Notifications
    if (notificationsRes.status === 'fulfilled' && notificationsRes.value.status === 200) {
        const data = await notificationsRes.value.json();
        if (Array.isArray(data.data)) {
            if (unreadNotificationsVal) unreadNotificationsVal.textContent = data.data.length;
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const token = localStorage.getItem('bbms_token');
    const role = localStorage.getItem('bbms_role');

    if (!token || role !== 'ADMIN') {
        handleUnauthorized();
        return;
    }

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            handleLogout();
        });
    }

    const adminUser = JSON.parse(localStorage.getItem('bbms_user') || '{}');
    const adminWelcomeName = document.getElementById('adminWelcomeName');
    if (adminWelcomeName) adminWelcomeName.textContent = adminUser.full_name || 'System Administrator';

    loadAdminDashboard(token);
});
