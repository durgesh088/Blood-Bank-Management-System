/**
 * BBMS Donor Appointments Script (donor-appointments.js)
 * 
 * Handles loading authenticated donor appointment records (GET /api/appointments/my),
 * booking new appointments (POST /api/appointments), and updating status (PUT /api/appointments/:id/status).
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
 * Format ISO date string into user-friendly localized date string (e.g. "20 Nov 2026")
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
 * Fetch and display donor appointment records from GET /api/appointments/my
 * 
 * @param {string} token - JWT authentication token
 */
async function fetchAppointmentHistory(token) {
    const loadingContainer = document.getElementById('loadingContainer');
    const appointmentsTableContainer = document.getElementById('appointmentsTableContainer');
    const tableBody = document.getElementById('appointmentsTableBody');
    const emptyStateContainer = document.getElementById('emptyStateContainer');
    const errorNoticeContainer = document.getElementById('errorNoticeContainer');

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

        // Hide loading container
        if (loadingContainer) loadingContainer.style.display = 'none';

        if (response.status === 200 && Array.isArray(data.data)) {
            const appointments = data.data;

            if (appointments.length === 0) {
                // Show empty state
                if (appointmentsTableContainer) appointmentsTableContainer.style.display = 'none';
                if (emptyStateContainer) emptyStateContainer.style.display = 'block';
                if (errorNoticeContainer) errorNoticeContainer.style.display = 'none';
            } else {
                // Render appointments table
                if (tableBody) {
                    tableBody.innerHTML = appointments.map(apt => {
                        const statusClass = (apt.status || 'SCHEDULED').toLowerCase();
                        const isScheduled = apt.status === 'SCHEDULED';
                        const actionButton = isScheduled
                            ? `<button onclick="cancelAppointment(${apt.appointment_id})" class="nav-logout" style="padding: 4px 10px; font-size: 12px;">Cancel</button>`
                            : `<span style="color: #888; font-size: 12px;">--</span>`;

                        return `
                            <tr>
                                <td>#APT-${apt.appointment_id}</td>
                                <td>${formatDate(apt.appointment_date)}</td>
                                <td>${apt.appointment_time || 'N/A'}</td>
                                <td>${apt.location || 'Blood Bank'}</td>
                                <td><span class="badge badge-${statusClass}">${apt.status || 'SCHEDULED'}</span></td>
                                <td>${actionButton}</td>
                            </tr>
                        `;
                    }).join('');
                }

                if (appointmentsTableContainer) appointmentsTableContainer.style.display = 'block';
                if (emptyStateContainer) emptyStateContainer.style.display = 'none';
                if (errorNoticeContainer) errorNoticeContainer.style.display = 'none';
            }

        } else if (response.status === 404) {
            // Donor profile does not exist yet
            if (appointmentsTableContainer) appointmentsTableContainer.style.display = 'none';
            if (emptyStateContainer) emptyStateContainer.style.display = 'none';
            if (errorNoticeContainer) {
                errorNoticeContainer.textContent = 'Donor profile not found. Please complete your donor profile first before viewing or booking appointments.';
                errorNoticeContainer.style.display = 'block';
            }
        } else {
            const errorMsg = data.message || 'Failed to retrieve appointment history.';
            if (errorNoticeContainer) {
                errorNoticeContainer.textContent = errorMsg;
                errorNoticeContainer.style.display = 'block';
            }
        }
    } catch (error) {
        console.error('Error fetching appointment history:', error);
        if (loadingContainer) loadingContainer.style.display = 'none';
        if (errorNoticeContainer) {
            errorNoticeContainer.textContent = 'Unable to connect to server. Please check if the backend is running.';
            errorNoticeContainer.style.display = 'block';
        }
    }
}

/**
 * Handle New Appointment Form Submission (POST /api/appointments)
 * 
 * @param {Event} event 
 * @param {string} token 
 */
async function handleCreateAppointment(event, token) {
    event.preventDefault();

    const formMessage = document.getElementById('formMessage');
    const submitBtn = document.getElementById('submitBtn');

    // Extract form values
    const appointmentDate = document.getElementById('appointment_date').value.trim();
    const appointmentTime = document.getElementById('appointment_time').value.trim();
    const location = document.getElementById('location').value.trim();

    // Validate inputs according to backend specification
    if (!appointmentDate || !appointmentTime || !location) {
        showMessage(formMessage, 'Appointment Date, Time, and Location are required.', 'error');
        return;
    }

    showMessage(formMessage, 'Booking appointment...', 'info');
    if (submitBtn) submitBtn.disabled = true;

    try {
        const response = await fetch(`${API_BASE_URL}/api/appointments`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                appointment_date: appointmentDate,
                appointment_time: appointmentTime,
                location: location
            })
        });

        const data = await response.json();

        if (response.status === 201) {
            showMessage(formMessage, 'Appointment booked successfully!', 'success');
            event.target.reset(); // Reset form fields

            // Set default date back to tomorrow
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            const dateInput = document.getElementById('appointment_date');
            if (dateInput) dateInput.value = tomorrow.toISOString().split('T')[0];

            // Refresh appointment table in real-time
            setTimeout(() => {
                fetchAppointmentHistory(token);
            }, 1000);

        } else if (response.status === 401) {
            handleUnauthorized();
        } else {
            const errorMessage = data.message || 'Failed to book appointment.';
            showMessage(formMessage, errorMessage, 'error');
        }
    } catch (error) {
        console.error('Error booking appointment:', error);
        showMessage(formMessage, 'Unable to connect to server. Please check if the backend is running.', 'error');
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

/**
 * Handle Cancel Appointment (PUT /api/appointments/:id/status)
 * 
 * @param {number} appointmentId 
 */
async function cancelAppointment(appointmentId) {
    const token = localStorage.getItem('bbms_token');
    if (!token) return handleUnauthorized();

    if (!confirm('Are you sure you want to cancel this appointment?')) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/api/appointments/${appointmentId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                status: 'CANCELLED'
            })
        });

        const data = await response.json();

        if (response.status === 200) {
            fetchAppointmentHistory(token);
        } else if (response.status === 401) {
            handleUnauthorized();
        } else {
            alert(data.message || 'Failed to cancel appointment.');
        }
    } catch (error) {
        console.error('Error cancelling appointment:', error);
        alert('Unable to connect to server.');
    }
}

// Make cancelAppointment available globally for onclick event handler
window.cancelAppointment = cancelAppointment;

// Attach event listeners and run initialization when DOM is fully loaded
document.addEventListener('DOMContentLoaded', () => {
    // 1. Authenticated Page Guard: Verify token presence and DONOR role
    const token = localStorage.getItem('bbms_token');
    const role = localStorage.getItem('bbms_role');

    if (!token || role !== 'DONOR') {
        handleUnauthorized();
        return;
    }

    // 2. Set default date input to tomorrow's date
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dateInput = document.getElementById('appointment_date');
    if (dateInput) {
        dateInput.value = tomorrow.toISOString().split('T')[0];
    }

    // 3. Attach Logout Event Listener
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            handleLogout();
        });
    }

    // 4. Attach Create Appointment Form Listener
    const createAppointmentForm = document.getElementById('createAppointmentForm');
    if (createAppointmentForm) {
        createAppointmentForm.addEventListener('submit', (e) => handleCreateAppointment(e, token));
    }

    // 5. Fetch initial appointment history
    fetchAppointmentHistory(token);
});
