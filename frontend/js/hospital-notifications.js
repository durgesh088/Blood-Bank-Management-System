/**
 * BBMS Hospital Notifications Script (hospital-notifications.js)
 * 
 * Handles fetching received notifications (GET /api/notifications & GET /api/notifications/unread),
 * marking single notification as read (PUT /api/notifications/:id/read),
 * marking all notifications as read (PUT /api/notifications/read-all),
 * and dispatching notifications to target users (POST /api/notifications).
 */

// Base URL for the Express backend API
const API_BASE_URL = 'http://localhost:5000';

let currentFilter = 'all'; // Default filter: 'all' or 'unread'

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
 * Format ISO date string into user-friendly localized date & time string
 * 
 * @param {string} dateString 
 * @returns {string} Formatted date & time
 */
function formatDateTime(dateString) {
    if (!dateString) return 'N/A';
    const options = { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    };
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
 * Fetch and display received notifications for the hospital account
 * 
 * @param {string} filter - 'all' or 'unread'
 */
async function fetchNotifications(filter = 'all') {
    const token = localStorage.getItem('bbms_token');
    if (!token) return handleUnauthorized();

    currentFilter = filter;

    const loadingContainer = document.getElementById('loadingContainer');
    const listContainer = document.getElementById('notificationsListContainer');
    const notifList = document.getElementById('notificationsList');
    const emptyStateContainer = document.getElementById('emptyStateContainer');
    const errorNoticeContainer = document.getElementById('errorNoticeContainer');
    const unreadCountBadge = document.getElementById('unreadCountBadge');

    // Update filter button active states
    const filterAllBtn = document.getElementById('filterAllBtn');
    const filterUnreadBtn = document.getElementById('filterUnreadBtn');
    if (filterAllBtn) filterAllBtn.classList.toggle('active', filter === 'all');
    if (filterUnreadBtn) filterUnreadBtn.classList.toggle('active', filter === 'unread');

    // Also fetch unread count explicitly from GET /api/notifications/unread
    try {
        const unreadRes = await fetch(`${API_BASE_URL}/api/notifications/unread`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        if (unreadRes.status === 200) {
            const unreadData = await unreadRes.json();
            if (Array.isArray(unreadData.data) && unreadCountBadge) {
                unreadCountBadge.textContent = `${unreadData.data.length} Unread`;
            }
        }
    } catch (e) {
        console.error('Error fetching unread count:', e);
    }

    const endpoint = filter === 'unread' ? '/api/notifications/unread' : '/api/notifications';

    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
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
            const notifications = data.data;

            if (notifications.length === 0) {
                if (listContainer) listContainer.style.display = 'none';
                if (emptyStateContainer) {
                    const emptyText = emptyStateContainer.querySelector('.empty-state');
                    if (emptyText) {
                        emptyText.textContent = filter === 'unread' ? 'No unread notifications.' : 'No notifications found.';
                    }
                    emptyStateContainer.style.display = 'block';
                }
                if (errorNoticeContainer) errorNoticeContainer.style.display = 'none';
            } else {
                if (notifList) {
                    notifList.innerHTML = notifications.map(notif => {
                        const isRead = Boolean(notif.is_read);
                        const itemClass = isRead ? 'notification-item' : 'notification-item unread';
                        const markReadAction = !isRead 
                            ? `<button onclick="markSingleAsRead(${notif.notification_id})" class="btn-filter" style="padding: 4px 12px; font-size: 12px; flex-shrink: 0;">Mark as Read</button>`
                            : `<span style="font-size: 12px; color: #888888; flex-shrink: 0;">Read</span>`;

                        return `
                            <li class="${itemClass}">
                                <div class="notif-content">
                                    <div style="font-size: 14px; color: #222;">${notif.message}</div>
                                    <span class="notif-time">${formatDateTime(notif.created_at)}</span>
                                </div>
                                <div>
                                    ${markReadAction}
                                </div>
                            </li>
                        `;
                    }).join('');
                }

                if (listContainer) listContainer.style.display = 'block';
                if (emptyStateContainer) emptyStateContainer.style.display = 'none';
                if (errorNoticeContainer) errorNoticeContainer.style.display = 'none';
            }
        } else {
            const errorMsg = data.message || 'Failed to retrieve notifications.';
            if (errorNoticeContainer) {
                errorNoticeContainer.textContent = errorMsg;
                errorNoticeContainer.style.display = 'block';
            }
        }
    } catch (error) {
        console.error('Error fetching notifications:', error);
        if (loadingContainer) loadingContainer.style.display = 'none';
        if (errorNoticeContainer) {
            errorNoticeContainer.textContent = 'Unable to connect to server. Please check if backend is running.';
            errorNoticeContainer.style.display = 'block';
        }
    }
}

/**
 * Mark a single notification as read (PUT /api/notifications/:id/read)
 * 
 * @param {number} notificationId 
 */
async function markSingleAsRead(notificationId) {
    const token = localStorage.getItem('bbms_token');
    if (!token) return handleUnauthorized();

    try {
        const response = await fetch(`${API_BASE_URL}/api/notifications/${notificationId}/read`, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (response.status === 200) {
            fetchNotifications(currentFilter);
        } else if (response.status === 401) {
            handleUnauthorized();
        } else {
            const data = await response.json();
            alert(data.message || 'Failed to mark notification as read.');
        }
    } catch (error) {
        console.error('Error marking notification as read:', error);
        alert('Unable to connect to server.');
    }
}

/**
 * Mark all notifications as read for the authenticated hospital (PUT /api/notifications/read-all)
 */
async function markAllAsRead() {
    const token = localStorage.getItem('bbms_token');
    if (!token) return handleUnauthorized();

    try {
        const response = await fetch(`${API_BASE_URL}/api/notifications/read-all`, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (response.status === 200) {
            fetchNotifications(currentFilter);
        } else if (response.status === 401) {
            handleUnauthorized();
        } else {
            const data = await response.json();
            alert(data.message || 'Failed to mark all notifications as read.');
        }
    } catch (error) {
        console.error('Error marking all notifications as read:', error);
        alert('Unable to connect to server.');
    }
}

/**
 * Handle Send Notification Form Submission (POST /api/notifications)
 * 
 * @param {Event} event 
 * @param {string} token 
 */
async function handleSendNotification(event, token) {
    event.preventDefault();

    const formMessage = document.getElementById('formMessage');
    const submitBtn = document.getElementById('submitBtn');

    // Extract form field values
    const targetUserIdVal = document.getElementById('target_user_id').value.trim();
    const message = document.getElementById('message').value.trim();

    const parsedUserId = parseInt(targetUserIdVal, 10);

    // Validate inputs according to backend rules
    if (!targetUserIdVal || isNaN(parsedUserId) || parsedUserId <= 0) {
        showMessage(formMessage, 'Please enter a valid positive Target User ID.', 'error');
        return;
    }

    if (!message) {
        showMessage(formMessage, 'Notification Message is required.', 'error');
        return;
    }

    showMessage(formMessage, 'Sending notification...', 'info');
    if (submitBtn) submitBtn.disabled = true;

    try {
        const response = await fetch(`${API_BASE_URL}/api/notifications`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                target_user_id: parsedUserId,
                message: message
            })
        });

        const data = await response.json();

        if (response.status === 201) {
            showMessage(formMessage, 'Notification sent successfully!', 'success');
            event.target.reset();

        } else if (response.status === 404) {
            showMessage(formMessage, 'Target user not found in the system.', 'error');
        } else if (response.status === 401) {
            handleUnauthorized();
        } else if (response.status === 403) {
            showMessage(formMessage, 'Forbidden: You are not authorized to send notifications.', 'error');
        } else {
            const errorMessage = data.message || 'Failed to send notification.';
            showMessage(formMessage, errorMessage, 'error');
        }
    } catch (error) {
        console.error('Error sending notification:', error);
        showMessage(formMessage, 'Unable to connect to server. Please check if backend is running.', 'error');
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

// Export functions globally for inline HTML onclick triggers
window.markSingleAsRead = markSingleAsRead;
window.markAllAsRead = markAllAsRead;
window.fetchNotifications = fetchNotifications;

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

    // 3. Attach Filter Bar Event Listeners
    const filterAllBtn = document.getElementById('filterAllBtn');
    if (filterAllBtn) {
        filterAllBtn.addEventListener('click', () => fetchNotifications('all'));
    }

    const filterUnreadBtn = document.getElementById('filterUnreadBtn');
    if (filterUnreadBtn) {
        filterUnreadBtn.addEventListener('click', () => fetchNotifications('unread'));
    }

    const markAllReadBtn = document.getElementById('markAllReadBtn');
    if (markAllReadBtn) {
        markAllReadBtn.addEventListener('click', () => markAllAsRead());
    }

    // 4. Attach Send Notification Form Listener
    const sendNotificationForm = document.getElementById('sendNotificationForm');
    if (sendNotificationForm) {
        sendNotificationForm.addEventListener('submit', (e) => handleSendNotification(e, token));
    }

    // 5. Fetch initial complete notifications list
    fetchNotifications('all');
});
