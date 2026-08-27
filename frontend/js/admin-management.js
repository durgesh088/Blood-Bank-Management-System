/**
 * BBMS Admin Management Script (admin-management.js)
 * 
 * Enables authenticated ADMIN users to view existing administrators (GET /api/admin/users)
 * and appoint new administrator accounts (POST /api/admin/users).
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

async function confirmAndDeleteUser(userId, role, fullName) {
    const token = localStorage.getItem('bbms_token');
    if (!token) return handleUnauthorized();

    let confirmMsg = `Delete ${role} user account '${fullName}' (#USR-${userId}) permanently?\n\nDeleting this account will also remove the associated profile and dependent records. This action cannot be undone.`;
    if (role === 'ADMIN') {
        confirmMsg = `⚠️ WARNING: You are deleting an administrator account ('${fullName}', #USR-${userId})!\n\nDeleting another administrator will permanently revoke their access. This action cannot be undone.\n\nAre you sure you want to proceed with deleting this admin?`;
    }

    if (!confirm(confirmMsg)) return;

    try {
        const response = await fetch(`${API_BASE_URL}/api/admin/users/${userId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (response.status === 200) {
            alert(data.message || 'User account deleted successfully.');
            fetchAdminUsers();
        } else if (response.status === 401) {
            handleUnauthorized();
        } else {
            alert(data.message || 'Failed to delete user account.');
        }
    } catch (error) {
        console.error('Error deleting user:', error);
        alert('Unable to connect to server.');
    }
}

async function fetchAdminUsers() {
    const token = localStorage.getItem('bbms_token');
    if (!token) return handleUnauthorized();

    const roleFilterSelect = document.getElementById('roleFilter');
    const selectedRole = roleFilterSelect ? roleFilterSelect.value : 'ALL';

    const loadingContainer = document.getElementById('loadingContainer');
    const tableContainer = document.getElementById('adminTableContainer');
    const tableBody = document.getElementById('adminTableBody');
    const emptyStateContainer = document.getElementById('emptyStateContainer');
    const errorNoticeContainer = document.getElementById('errorNoticeContainer');
    const totalBadge = document.getElementById('totalAdminBadge');

    let currentUserId = null;
    try {
        const userObj = JSON.parse(localStorage.getItem('bbms_user'));
        if (userObj && userObj.user_id) currentUserId = userObj.user_id;
    } catch (e) {}

    try {
        const url = selectedRole && selectedRole !== 'ALL' 
            ? `${API_BASE_URL}/api/admin/users?role=${selectedRole}`
            : `${API_BASE_URL}/api/admin/users`;

        const response = await fetch(url, {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.status === 401) return handleUnauthorized();

        const data = await response.json();
        if (loadingContainer) loadingContainer.style.display = 'none';

        if (response.status === 200 && Array.isArray(data.data)) {
            const users = data.data;

            if (totalBadge) totalBadge.textContent = `${users.length} Account(s)`;

            if (users.length === 0) {
                if (tableContainer) tableContainer.style.display = 'none';
                if (emptyStateContainer) emptyStateContainer.style.display = 'block';
                if (errorNoticeContainer) errorNoticeContainer.style.display = 'none';
            } else {
                if (tableBody) {
                    tableBody.innerHTML = users.map(u => {
                        let actionBtnHtml = '';
                        if (u.user_id === currentUserId) {
                            actionBtnHtml = `<span style="font-size: 11px; color: #94a3b8; font-weight: 600;">Current User</span>`;
                        } else if (u.role === 'ADMIN') {
                            actionBtnHtml = `<button onclick="confirmAndDeleteUser(${u.user_id}, '${u.role}', '${u.full_name.replace(/'/g, "\\'")}')" class="btn-filter" style="background: #ea580c; color: #fff; border: none; padding: 4px 10px; font-size: 11px; font-weight: 600; border-radius: 4px;">Delete Admin</button>`;
                        } else {
                            actionBtnHtml = `<button onclick="confirmAndDeleteUser(${u.user_id}, '${u.role}', '${u.full_name.replace(/'/g, "\\'")}')" class="btn-filter" style="background: #ef4444; color: #fff; border: none; padding: 4px 10px; font-size: 11px; font-weight: 600; border-radius: 4px;">Delete User</button>`;
                        }

                        return `
                            <tr>
                                <td>#USR-${u.user_id}</td>
                                <td><strong>${u.full_name}</strong></td>
                                <td>${u.email}</td>
                                <td><span class="badge-admin badge-${u.role.toLowerCase()}">${u.role}</span></td>
                                <td>${formatDate(u.created_at)}</td>
                                <td>${actionBtnHtml}</td>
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
                errorNoticeContainer.textContent = data.message || 'Failed to retrieve system users.';
                errorNoticeContainer.style.display = 'block';
            }
        }
    } catch (error) {
        console.error('Error fetching system users:', error);
        if (loadingContainer) loadingContainer.style.display = 'none';
        if (errorNoticeContainer) {
            errorNoticeContainer.textContent = 'Unable to connect to server.';
            errorNoticeContainer.style.display = 'block';
        }
    }
}

async function handleCreateAdmin(event, token) {
    event.preventDefault();

    const formMessage = document.getElementById('createAdminMessage');
    const submitBtn = document.getElementById('submitBtn');

    const fullName = document.getElementById('full_name').value.trim();
    const email = document.getElementById('email').value.trim();
    const phone = document.getElementById('phone').value.trim();
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirm_password').value;

    if (!fullName || !email || !password || !confirmPassword) {
        showMessage(formMessage, 'Please fill in all required fields.', 'error');
        return;
    }

    if (password !== confirmPassword) {
        showMessage(formMessage, 'Password and Confirm Password do not match.', 'error');
        return;
    }

    if (password.length < 6) {
        showMessage(formMessage, 'Password must be at least 6 characters long.', 'error');
        return;
    }

    showMessage(formMessage, 'Creating administrator account...', 'info');
    if (submitBtn) submitBtn.disabled = true;

    try {
        const response = await fetch(`${API_BASE_URL}/api/admin/users`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                full_name: fullName,
                email: email,
                password: password,
                phone: phone
            })
        });

        const data = await response.json();

        if (response.status === 201) {
            showMessage(formMessage, 'Admin user created successfully!', 'success');
            event.target.reset();
            fetchAdminUsers(token);
        } else if (response.status === 409) {
            showMessage(formMessage, 'Email address is already registered.', 'error');
        } else if (response.status === 401) {
            handleUnauthorized();
        } else {
            showMessage(formMessage, data.message || 'Failed to create admin user.', 'error');
        }
    } catch (error) {
        console.error('Error creating admin user:', error);
        showMessage(formMessage, 'Unable to connect to server.', 'error');
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

window.confirmAndDeleteUser = confirmAndDeleteUser;
window.fetchAdminUsers = fetchAdminUsers;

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

    const roleFilter = document.getElementById('roleFilter');
    if (roleFilter) {
        roleFilter.addEventListener('change', () => fetchAdminUsers());
    }

    const createAdminForm = document.getElementById('createAdminForm');
    if (createAdminForm) {
        createAdminForm.addEventListener('submit', (e) => handleCreateAdmin(e, token));
    }

    fetchAdminUsers();
});
