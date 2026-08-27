/**
 * BBMS Donor Campaigns Script (campaigns.js)
 * 
 * Handles fetching available blood donation campaigns (GET /api/campaigns),
 * fetching registered campaigns for current donor (GET /api/campaigns/my-registrations),
 * and registering the authenticated donor as a participant (POST /api/campaigns/:id/participants).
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
 * Format ISO date string into user-friendly localized date string (e.g. "9 Dec 2026")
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
 * Fetch and display all campaigns from GET /api/campaigns and donor registrations
 * 
 * @param {string} token - JWT authentication token
 */
async function fetchCampaigns(token) {
    const loadingContainer = document.getElementById('loadingContainer');
    const campaignsGrid = document.getElementById('campaignsGrid');
    const emptyStateContainer = document.getElementById('emptyStateContainer');
    const errorNoticeContainer = document.getElementById('errorNoticeContainer');

    try {
        const [cRes, myRegRes] = await Promise.all([
            fetch(`${API_BASE_URL}/api/campaigns`, { headers: { 'Authorization': `Bearer ${token}` } }),
            fetch(`${API_BASE_URL}/api/campaigns/my-registrations`, { headers: { 'Authorization': `Bearer ${token}` } })
        ]);

        if (cRes.status === 401 || myRegRes.status === 401) {
            handleUnauthorized();
            return;
        }

        const data = await cRes.json();
        const myRegData = await myRegRes.json();
        const registeredIds = Array.isArray(myRegData.data) ? myRegData.data : [];

        // Hide loading container
        if (loadingContainer) loadingContainer.style.display = 'none';

        if (cRes.status === 200 && Array.isArray(data.data)) {
            const campaigns = data.data;

            if (campaigns.length === 0) {
                if (campaignsGrid) campaignsGrid.style.display = 'none';
                if (emptyStateContainer) emptyStateContainer.style.display = 'block';
                if (errorNoticeContainer) errorNoticeContainer.style.display = 'none';
            } else {
                if (campaignsGrid) {
                    campaignsGrid.innerHTML = campaigns.map(camp => {
                        const statusClass = (camp.status || 'UPCOMING').toLowerCase();
                        const isRegistered = registeredIds.includes(camp.campaign_id);
                        const canRegister = camp.status === 'UPCOMING' || camp.status === 'ONGOING';

                        let actionButton = '';
                        if (isRegistered) {
                            actionButton = `<span class="badge badge-success" style="font-size: 13px; font-weight: 600; padding: 8px 16px; background: #dcfce7; color: #166534; border-radius: 6px; display: inline-block;">✓ Registered</span>`;
                        } else if (!canRegister) {
                            actionButton = `<span style="font-size: 13px; color: #888888; font-weight: 600;">Registration Closed</span>`;
                        } else {
                            actionButton = `<button id="regBtn_${camp.campaign_id}" onclick="registerForCampaign(${camp.campaign_id})" class="submit-btn" style="padding: 8px 16px; font-size: 13px;">Register to Participate</button>`;
                        }

                        return `
                            <article class="campaign-card">
                                <div>
                                    <div class="campaign-card-header">
                                        <h3>${camp.campaign_name}</h3>
                                        <span class="badge badge-${statusClass}">${camp.status || 'UPCOMING'}</span>
                                    </div>
                                    <div class="campaign-meta">
                                        <div class="campaign-meta-item">🏥 <strong>${camp.hospital_name}</strong> (${camp.city || 'Calicut'})</div>
                                        <div class="campaign-meta-item">📅 Date: ${formatDate(camp.campaign_date)}</div>
                                        <div class="campaign-meta-item">📍 Location: ${camp.location}</div>
                                    </div>
                                    <p class="campaign-description">${camp.description || 'No additional description provided.'}</p>
                                </div>
                                <div class="campaign-footer" id="campFooter_${camp.campaign_id}">
                                    <span style="font-size: 12px; color: #777777;">ID: #CMP-${camp.campaign_id}</span>
                                    ${actionButton}
                                </div>
                            </article>
                        `;
                    }).join('');
                }

                if (campaignsGrid) campaignsGrid.style.display = 'grid';
                if (emptyStateContainer) emptyStateContainer.style.display = 'none';
                if (errorNoticeContainer) errorNoticeContainer.style.display = 'none';
            }
        } else {
            const errorMsg = data.message || 'Failed to retrieve campaigns.';
            if (errorNoticeContainer) {
                errorNoticeContainer.textContent = errorMsg;
                errorNoticeContainer.style.display = 'block';
            }
        }
    } catch (error) {
        console.error('Error fetching campaigns:', error);
        if (loadingContainer) loadingContainer.style.display = 'none';
        if (errorNoticeContainer) {
            errorNoticeContainer.textContent = 'Unable to connect to server. Please check if the backend is running.';
            errorNoticeContainer.style.display = 'block';
        }
    }
}

/**
 * Register donor as participant for a campaign (POST /api/campaigns/:id/participants)
 * 
 * @param {number} campaignId 
 */
async function registerForCampaign(campaignId) {
    const token = localStorage.getItem('bbms_token');
    if (!token) return handleUnauthorized();

    const regBtn = document.getElementById(`regBtn_${campaignId}`);
    if (regBtn) {
        regBtn.disabled = true;
        regBtn.textContent = 'Registering...';
    }

    try {
        const response = await fetch(`${API_BASE_URL}/api/campaigns/${campaignId}/participants`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (response.status === 201) {
            alert('Registered for campaign successfully! Thank you for participating.');
            // Update card UI immediately to Registered state without full page refresh
            const footer = document.getElementById(`campFooter_${campaignId}`);
            if (footer) {
                footer.innerHTML = `
                    <span style="font-size: 12px; color: #777777;">ID: #CMP-${campaignId}</span>
                    <span class="badge badge-success" style="font-size: 13px; font-weight: 600; padding: 8px 16px; background: #dcfce7; color: #166534; border-radius: 6px; display: inline-block;">✓ Registered</span>
                `;
            }
        } else if (response.status === 409) {
            alert(data.message || 'You are already registered for this campaign.');
            fetchCampaigns(token);
        } else if (response.status === 401) {
            handleUnauthorized();
        } else {
            alert(data.message || 'Failed to register for campaign.');
            if (regBtn) {
                regBtn.disabled = false;
                regBtn.textContent = 'Register to Participate';
            }
        }
    } catch (error) {
        console.error('Error registering for campaign:', error);
        alert('Unable to connect to server. Please check your connection.');
        if (regBtn) {
            regBtn.disabled = false;
            regBtn.textContent = 'Register to Participate';
        }
    }
}

// Make registerForCampaign available globally for inline onclick handler
window.registerForCampaign = registerForCampaign;

// Attach event listeners and run initialization on DOMContentLoaded
document.addEventListener('DOMContentLoaded', () => {
    // 1. Authenticated Page Guard: Verify token presence and DONOR role
    const token = localStorage.getItem('bbms_token');
    const role = localStorage.getItem('bbms_role');

    if (!token || role !== 'DONOR') {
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

    // 3. Fetch campaigns list & donor registrations
    fetchCampaigns(token);
});
