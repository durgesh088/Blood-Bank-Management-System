/**
 * BBMS Admin Appointments Script (admin-appointments.js)
 * 
 * Fetches all appointments (GET /api/appointments) and provides
 * status management (PUT /api/appointments/:id/status) for ADMIN role.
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

function handleLogout() {
    localStorage.removeItem('bbms_token');
    localStorage.removeItem('bbms_user');
    localStorage.removeItem('bbms_role');
    window.location.href = '../login.html';
}

async function updateAppointmentStatus(appointmentId, newStatus) {
    const token = localStorage.getItem('bbms_token');
    if (!token) return handleUnauthorized();

    let confirmMsg = 'Are you sure you want to update this appointment status?';
    if (newStatus === 'COMPLETED') {
        confirmMsg = 'Mark this appointment as COMPLETED? This will confirm actual donor attendance, record a verified donation, and update blood inventory. This action cannot be undone.';
    } else if (newStatus === 'CANCELLED') {
        confirmMsg = 'Cancel this appointment? This action cannot be undone.';
    }

    if (!confirm(confirmMsg)) {
        fetchAllAppointments(token);
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/api/appointments/${appointmentId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ status: newStatus })
        });

        const data = await response.json();

        if (response.status === 200) {
            alert(data.message || 'Appointment status updated successfully.');
            fetchAllAppointments(token);
        } else if (response.status === 401) {
            handleUnauthorized();
        } else {
            alert(data.message || 'Failed to update appointment status.');
            fetchAllAppointments(token);
        }
    } catch (error) {
        console.error('Error updating appointment status:', error);
        alert('Unable to connect to server.');
        fetchAllAppointments(token);
    }
}

async function fetchAllAppointments(token) {
    const loadingContainer = document.getElementById('loadingContainer');
    const tableContainer = document.getElementById('appointmentsTableContainer');
    const tableBody = document.getElementById('appointmentsTableBody');
    const emptyStateContainer = document.getElementById('emptyStateContainer');
    const errorNoticeContainer = document.getElementById('errorNoticeContainer');
    const totalBadge = document.getElementById('totalAppointmentsBadge');

    try {
        const response = await fetch(`${API_BASE_URL}/api/appointments`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.status === 401) return handleUnauthorized();

        const data = await response.json();
        if (loadingContainer) loadingContainer.style.display = 'none';

        if (response.status === 200 && Array.isArray(data.data)) {
            const appointments = data.data;

            if (totalBadge) totalBadge.textContent = `${appointments.length} Total Appointments`;

            if (appointments.length === 0) {
                if (tableContainer) tableContainer.style.display = 'none';
                if (emptyStateContainer) emptyStateContainer.style.display = 'block';
                if (errorNoticeContainer) errorNoticeContainer.style.display = 'none';
            } else {
                if (tableBody) {
                    tableBody.innerHTML = appointments.map(app => {
                        let statusCellHtml = '';
                        if (app.status === 'SCHEDULED') {
                            statusCellHtml = `
                                <select onchange="updateAppointmentStatus(${app.appointment_id}, this.value)" class="form-select-sm" style="padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: 600;">
                                    <option value="SCHEDULED" selected disabled>SCHEDULED</option>
                                    <option value="COMPLETED">COMPLETED</option>
                                    <option value="CANCELLED">CANCELLED</option>
                                </select>
                            `;
                        } else if (app.status === 'COMPLETED') {
                            statusCellHtml = `<span class="badge-admin badge-completed" style="font-size: 12px; font-weight: 600; padding: 4px 10px; background: #dcfce7; color: #166534; border-radius: 4px;">COMPLETED</span>`;
                        } else if (app.status === 'CANCELLED') {
                            statusCellHtml = `<span class="badge-admin badge-cancelled" style="font-size: 12px; font-weight: 600; padding: 4px 10px; background: #fee2e2; color: #991b1b; border-radius: 4px;">CANCELLED</span>`;
                        } else {
                            statusCellHtml = `<span class="badge-admin" style="font-size: 12px;">${app.status}</span>`;
                        }

                        return `
                            <tr>
                                <td>#APP-${app.appointment_id}</td>
                                <td>
                                    <strong>${app.donor_name || 'Donor'}</strong><br>
                                    <small style="color: #666;">${app.donor_email || ''} ${app.donor_phone ? '| Ph: ' + app.donor_phone : ''}</small>
                                </td>
                                <td><strong>${app.blood_group || 'N/A'}</strong></td>
                                <td>${formatDate(app.appointment_date)}</td>
                                <td>${statusCellHtml}</td>
                            </tr>
                        `;
                    }).join('');
                }
                if (tableContainer) tableContainer.style.display = 'block';
                if (emptyStateContainer) emptyStateContainer.style.display = 'none';
                if (errorNoticeContainer) errorNoticeContainer.style.display = 'none';
            }
        } else {
            if (errorNoticeContainer) {
                errorNoticeContainer.textContent = data.message || 'Failed to retrieve appointments.';
                errorNoticeContainer.style.display = 'block';
            }
        }
    } catch (error) {
        console.error('Error fetching appointments:', error);
        if (loadingContainer) loadingContainer.style.display = 'none';
        if (errorNoticeContainer) {
            errorNoticeContainer.textContent = 'Unable to connect to server.';
            errorNoticeContainer.style.display = 'block';
        }
    }
}

window.updateAppointmentStatus = updateAppointmentStatus;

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

    fetchAllAppointments(token);
});
