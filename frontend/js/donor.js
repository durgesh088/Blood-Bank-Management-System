/**
 * BBMS Donor Dashboard Script (donor.js)
 * 
 * Handles authenticated donor interactions, profile data loading, summary statistics,
 * recent activity rendering, and secure logout.
 */

// Base URL for the Express backend API
const API_BASE_URL = 'http://localhost:5000';

/**
 * Helper function to handle unauthorized (HTTP 401) responses or missing tokens
 * by clearing local storage and redirecting to the login page.
 */
function handleUnauthorized() {
    console.warn('Authentication token invalid, expired, or missing. Redirecting to login.');
    localStorage.removeItem('bbms_token');
    localStorage.removeItem('bbms_user');
    localStorage.removeItem('bbms_role');
    window.location.href = '../login.html';
}

/**
 * Format ISO date string into user-friendly localized date string (e.g. "26 Aug 2026")
 * 
 * @param {string} dateString 
 * @returns {string} Formatted date
 */
function formatDate(dateString) {
    if (!dateString) return 'N/A';
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    return new Date(dateString).toLocaleDateString(undefined, options);
}

/**
 * Handle user logout by clearing authentication credentials and redirecting to login.
 */
function handleLogout() {
    localStorage.removeItem('bbms_token');
    localStorage.removeItem('bbms_user');
    localStorage.removeItem('bbms_role');
    window.location.href = '../login.html';
}

/**
 * Fetch and load donor profile data from GET /api/donors/profile
 * 
 * @param {string} token - JWT authentication token
 */
async function loadDonorProfile(token) {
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

        if (response.status === 200 && data.data) {
            const profile = data.data;

            // Update UI elements with retrieved profile data
            const bloodGroupEl = document.getElementById('statBloodGroup');
            if (bloodGroupEl) bloodGroupEl.textContent = profile.blood_group || 'Not Set';

            const eligibilityEl = document.getElementById('statEligibility');
            if (eligibilityEl) {
                const status = profile.eligibility_status || 'UNKNOWN';
                eligibilityEl.innerHTML = `<span class="badge badge-${status.toLowerCase()}">${status}</span>`;
            }

            // Update header welcome name if available
            const welcomeNameEl = document.getElementById('welcomeName');
            if (welcomeNameEl && profile.full_name) {
                welcomeNameEl.textContent = profile.full_name;
            }
        } else if (response.status === 404) {
            // Profile has not been created yet
            const bloodGroupEl = document.getElementById('statBloodGroup');
            if (bloodGroupEl) bloodGroupEl.textContent = 'Not Set';

            const eligibilityEl = document.getElementById('statEligibility');
            if (eligibilityEl) {
                eligibilityEl.innerHTML = `<span class="badge badge-pending">Profile Incomplete</span>`;
            }
        }
    } catch (error) {
        console.error('Error fetching donor profile:', error);
    }
}

/**
 * Fetch and load donor donation records from GET /api/donations/my
 * 
 * @param {string} token - JWT authentication token
 */
async function loadDonations(token) {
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

        if (response.status === 200 && Array.isArray(data.data)) {
            const donations = data.data;

            // Update Total Donations stat card
            const totalDonationsEl = document.getElementById('statTotalDonations');
            if (totalDonationsEl) {
                totalDonationsEl.textContent = donations.length;
            }

            // Render Recent Donations Table
            const tableBody = document.getElementById('recentDonationsBody');
            if (tableBody) {
                if (donations.length === 0) {
                    tableBody.innerHTML = `<tr><td colspan="4" class="empty-state">No donation records found.</td></tr>`;
                } else {
                    // Display top 3 most recent donations
                    const recent = donations.slice(0, 3);
                    tableBody.innerHTML = recent.map(donation => `
                        <tr>
                            <td>${formatDate(donation.donation_date)}</td>
                            <td><strong>${donation.blood_group}</strong></td>
                            <td>${donation.quantity} Unit(s)</td>
                            <td><span class="badge badge-${(donation.status || 'PENDING').toLowerCase()}">${donation.status || 'PENDING'}</span></td>
                        </tr>
                    `).join('');
                }
            }
        }
    } catch (error) {
        console.error('Error fetching donation records:', error);
    }
}

/**
 * Fetch and load donor appointment records from GET /api/appointments/my
 * 
 * @param {string} token - JWT authentication token
 */
async function loadAppointments(token) {
    try {
        const response = await fetch(`${API_BASE_URL}/api/appointments/my`, {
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

        if (response.status === 200 && Array.isArray(data.data)) {
            const appointments = data.data;

            // Find next upcoming scheduled appointment
            const scheduledApts = appointments.filter(a => a.status === 'SCHEDULED');
            const upcomingStatEl = document.getElementById('statUpcomingAppointment');

            if (upcomingStatEl) {
                if (scheduledApts.length > 0) {
                    upcomingStatEl.textContent = formatDate(scheduledApts[0].appointment_date);
                } else {
                    upcomingStatEl.textContent = 'None Scheduled';
                }
            }

            // Render Appointments Table
            const tableBody = document.getElementById('recentAppointmentsBody');
            if (tableBody) {
                if (appointments.length === 0) {
                    tableBody.innerHTML = `<tr><td colspan="4" class="empty-state">No appointments booked yet.</td></tr>`;
                } else {
                    // Display top 3 appointments
                    const recent = appointments.slice(0, 3);
                    tableBody.innerHTML = recent.map(apt => `
                        <tr>
                            <td>${formatDate(apt.appointment_date)}</td>
                            <td>${apt.appointment_time || 'N/A'}</td>
                            <td>${apt.location || 'Blood Bank'}</td>
                            <td><span class="badge badge-${(apt.status || 'SCHEDULED').toLowerCase()}">${apt.status || 'SCHEDULED'}</span></td>
                        </tr>
                    `).join('');
                }
            }
        }
    } catch (error) {
        console.error('Error fetching appointment records:', error);
    }
}

/**
 * Fetch and load unread notifications from GET /api/notifications/unread
 * 
 * @param {string} token - JWT authentication token
 */
async function loadNotifications(token) {
    try {
        const response = await fetch(`${API_BASE_URL}/api/notifications/unread`, {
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

        if (response.status === 200 && Array.isArray(data.data)) {
            const notifications = data.data;
            const notifContainer = document.getElementById('notificationsList');

            if (notifContainer) {
                if (notifications.length === 0) {
                    notifContainer.innerHTML = `<div class="empty-state">No unread notifications.</div>`;
                } else {
                    notifContainer.innerHTML = notifications.slice(0, 4).map(notif => `
                        <li class="notification-item unread">
                            <div>${notif.message}</div>
                            <span class="notif-time">${formatDate(notif.created_at)}</span>
                        </li>
                    `).join('');
                }
            }
        }
    } catch (error) {
        console.error('Error fetching notifications:', error);
    }
}

// Attach event listeners and run initializations on DOM content load
document.addEventListener('DOMContentLoaded', () => {
    // 1. Verify JWT presence and DONOR role requirement
    const token = localStorage.getItem('bbms_token');
    const role = localStorage.getItem('bbms_role');

    if (!token || role !== 'DONOR') {
        handleUnauthorized();
        return;
    }

    // 2. Set default user name from stored login object if available
    const storedUserRaw = localStorage.getItem('bbms_user');
    if (storedUserRaw) {
        try {
            const storedUser = JSON.parse(storedUserRaw);
            const welcomeNameEl = document.getElementById('welcomeName');
            if (welcomeNameEl && storedUser.full_name) {
                welcomeNameEl.textContent = storedUser.full_name;
            }
        } catch (e) {
            console.error('Failed to parse stored user:', e);
        }
    }

    // 3. Attach Logout Listener
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            handleLogout();
        });
    }

    // 4. Fetch dashboard data in parallel
    loadDonorProfile(token);
    loadDonations(token);
    loadAppointments(token);
    loadNotifications(token);
});
