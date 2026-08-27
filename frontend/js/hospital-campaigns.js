/**
 * BBMS Hospital Campaign Management Script (hospital-campaigns.js)
 * 
 * Handles listing campaigns (GET /api/campaigns), creating campaigns (POST /api/campaigns),
 * updating campaign status (PUT /api/campaigns/:id/status), viewing campaign details (GET /api/campaigns/:id),
 * and viewing registered participants (GET /api/campaigns/:id/participants).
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
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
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
 * Fetch and render campaigns list (GET /api/campaigns)
 * 
 * @param {string} token - JWT authentication token
 */
async function fetchCampaigns(token) {
    const loadingContainer = document.getElementById('loadingContainer');
    const tableContainer = document.getElementById('campaignsTableContainer');
    const tableBody = document.getElementById('campaignsTableBody');
    const emptyStateContainer = document.getElementById('emptyStateContainer');
    const errorNoticeContainer = document.getElementById('errorNoticeContainer');
    const totalCampaignsBadge = document.getElementById('totalCampaignsBadge');

    try {
        const response = await fetch(`${API_BASE_URL}/api/campaigns`, {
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
            const campaigns = data.data;

            if (totalCampaignsBadge) {
                totalCampaignsBadge.textContent = `${campaigns.length} Total Campaigns`;
            }

            if (campaigns.length === 0) {
                if (tableContainer) tableContainer.style.display = 'none';
                if (emptyStateContainer) emptyStateContainer.style.display = 'block';
                if (errorNoticeContainer) errorNoticeContainer.style.display = 'none';
            } else {
                // Concurrently fetch participant count for each campaign
                const campaignsWithCounts = await Promise.all(
                    campaigns.map(async (camp) => {
                        try {
                            const pRes = await fetch(`${API_BASE_URL}/api/campaigns/${camp.campaign_id}/participants`, {
                                headers: { 'Authorization': `Bearer ${token}` }
                            });
                            if (pRes.status === 200) {
                                const pData = await pRes.json();
                                return { ...camp, participant_count: Array.isArray(pData.data) ? pData.data.length : 0 };
                            }
                        } catch (err) {
                            console.error(`Error fetching participant count for campaign #${camp.campaign_id}:`, err);
                        }
                        return { ...camp, participant_count: 0 };
                    })
                );

                if (tableBody) {
                    tableBody.innerHTML = campaignsWithCounts.map(camp => {
                        const statusClass = (camp.status || 'UPCOMING').toLowerCase();

                        let statusCellHtml = '';
                        if (camp.status === 'UPCOMING') {
                            statusCellHtml = `
                                <div style="display: flex; align-items: center; gap: 8px;">
                                    <span class="badge badge-upcoming">${camp.status}</span>
                                    <button onclick="updateCampaignStatus(${camp.campaign_id}, 'ONGOING')" class="btn-filter" style="background: #3b82f6; color: #fff; border: none; padding: 4px 10px; font-size: 11px; font-weight: 600; border-radius: 4px;">Start Campaign</button>
                                </div>
                            `;
                        } else if (camp.status === 'ONGOING') {
                            statusCellHtml = `
                                <div style="display: flex; align-items: center; gap: 8px;">
                                    <span class="badge badge-ongoing">${camp.status}</span>
                                    <button onclick="updateCampaignStatus(${camp.campaign_id}, 'COMPLETED')" class="btn-filter" style="background: #10b981; color: #fff; border: none; padding: 4px 10px; font-size: 11px; font-weight: 600; border-radius: 4px;">Mark as Completed</button>
                                </div>
                            `;
                        } else if (camp.status === 'COMPLETED') {
                            statusCellHtml = `<span class="badge badge-completed" style="font-size: 12px; font-weight: 600; padding: 4px 10px; background: #dcfce7; color: #166534; border-radius: 4px;">COMPLETED</span>`;
                        } else if (camp.status === 'CANCELLED') {
                            statusCellHtml = `<span class="badge badge-cancelled" style="font-size: 12px; font-weight: 600; padding: 4px 10px; background: #fee2e2; color: #991b1b; border-radius: 4px;">CANCELLED</span>`;
                        } else {
                            statusCellHtml = `<span class="badge" style="font-size: 12px;">${camp.status}</span>`;
                        }

                        return `
                            <tr>
                                <td>#CMP-${camp.campaign_id}</td>
                                <td>
                                    <strong>${camp.campaign_name}</strong><br>
                                    <small style="color: #666;">${camp.hospital_name || ''}</small>
                                </td>
                                <td>${formatDate(camp.campaign_date)}</td>
                                <td>${camp.location}</td>
                                <td><span class="badge badge-normal" style="font-size: 11px;">${camp.participant_count} Registered</span></td>
                                <td>${statusCellHtml}</td>
                                <td>
                                    <button onclick="viewCampaignDetails(${camp.campaign_id})" class="btn-filter" style="padding: 4px 10px; font-size: 12px; margin-right: 4px;">Details</button>
                                    <button onclick="viewCampaignParticipants(${camp.campaign_id})" class="btn-filter" style="padding: 4px 10px; font-size: 12px;">View Participants</button>
                                </td>
                            </tr>
                        `;
                    }).join('');
                }

                if (tableContainer) tableContainer.style.display = 'block';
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
            errorNoticeContainer.textContent = 'Unable to connect to server. Please check if backend is running.';
            errorNoticeContainer.style.display = 'block';
        }
    }
}

/**
 * Handle Create New Campaign Form Submission (POST /api/campaigns)
 * 
 * @param {Event} event 
 * @param {string} token 
 */
async function handleCreateCampaign(event, token) {
    event.preventDefault();

    const formMessage = document.getElementById('formMessage');
    const submitBtn = document.getElementById('submitBtn');

    // Extract form field values
    const campaignName = document.getElementById('campaign_name').value.trim();
    const campaignDate = document.getElementById('campaign_date').value.trim();
    const location = document.getElementById('location').value.trim();
    const description = document.getElementById('description').value.trim();

    // Validate presence of required fields
    if (!campaignName || !campaignDate || !location) {
        showMessage(formMessage, 'Campaign Name, Date, and Location are required.', 'error');
        return;
    }

    const payload = {
        campaign_name: campaignName,
        campaign_date: campaignDate,
        location: location
    };
    if (description) {
        payload.description = description;
    }

    showMessage(formMessage, 'Creating campaign...', 'info');
    if (submitBtn) submitBtn.disabled = true;

    try {
        const response = await fetch(`${API_BASE_URL}/api/campaigns`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(payload)
        });

        const data = await response.json();

        if (response.status === 201) {
            showMessage(formMessage, 'Campaign created successfully!', 'success');
            event.target.reset();

            // Refresh table in real-time
            setTimeout(() => {
                fetchCampaigns(token);
            }, 1000);

        } else if (response.status === 401) {
            handleUnauthorized();
        } else {
            const errorMessage = data.message || 'Failed to create campaign.';
            showMessage(formMessage, errorMessage, 'error');
        }
    } catch (error) {
        console.error('Error creating campaign:', error);
        showMessage(formMessage, 'Unable to connect to server. Please check if backend is running.', 'error');
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

/**
 * Handle Updating Campaign Status (PUT /api/campaigns/:id/status)
 * 
 * @param {number} campaignId 
 * @param {string} newStatus 
 */
async function updateCampaignStatus(campaignId, newStatus) {
    const token = localStorage.getItem('bbms_token');
    if (!token) return handleUnauthorized();

    let confirmMsg = 'Are you sure you want to update the campaign status?';
    if (newStatus === 'ONGOING') {
        confirmMsg = 'Are you sure you want to mark this campaign as ongoing?';
    } else if (newStatus === 'COMPLETED') {
        confirmMsg = 'Are you sure you want to mark this campaign as completed? This action cannot be undone.';
    } else if (newStatus === 'CANCELLED') {
        confirmMsg = 'Are you sure you want to cancel this campaign? This action cannot be undone.';
    }

    if (!confirm(confirmMsg)) {
        fetchCampaigns(token);
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/api/campaigns/${campaignId}/status`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                status: newStatus
            })
        });

        const data = await response.json();

        if (response.status === 200) {
            alert(data.message || 'Campaign status updated successfully.');
            fetchCampaigns(token);
        } else if (response.status === 401) {
            handleUnauthorized();
        } else {
            alert(data.message || 'You are not authorized to update this campaign status.');
            fetchCampaigns(token); // Reset select UI back to backend truth
        }
    } catch (error) {
        console.error('Error updating campaign status:', error);
        alert('Unable to connect to server.');
        fetchCampaigns(token);
    }
}

/**
 * View Campaign Detailed Information (GET /api/campaigns/:id)
 * 
 * @param {number} campaignId 
 */
async function viewCampaignDetails(campaignId) {
    const token = localStorage.getItem('bbms_token');
    if (!token) return handleUnauthorized();

    const detailsCard = document.getElementById('detailsCard');
    const detailsContent = document.getElementById('detailsContent');

    try {
        const response = await fetch(`${API_BASE_URL}/api/campaigns/${campaignId}`, {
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
            const c = data.data;
            if (detailsContent) {
                detailsContent.innerHTML = `
                    <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 16px;">
                        <h4 style="font-size: 20px; color: #222; margin: 0;">${c.campaign_name}</h4>
                        <span class="badge badge-${(c.status || 'UPCOMING').toLowerCase()}">${c.status || 'UPCOMING'}</span>
                    </div>
                    <div class="profile-details-grid">
                        <div class="detail-item">
                            <label>Campaign ID</label>
                            <span>#CMP-${c.campaign_id}</span>
                        </div>
                        <div class="detail-item">
                            <label>Organizing Hospital</label>
                            <span>${c.hospital_name}</span>
                        </div>
                        <div class="detail-item">
                            <label>Campaign Date</label>
                            <span>${formatDate(c.campaign_date)}</span>
                        </div>
                        <div class="detail-item">
                            <label>Event Location</label>
                            <span>${c.location}</span>
                        </div>
                        <div class="detail-item">
                            <label>City</label>
                            <span>${c.city || 'N/A'}</span>
                        </div>
                        <div class="detail-item">
                            <label>Hospital Phone</label>
                            <span>${c.hospital_phone || 'N/A'}</span>
                        </div>
                    </div>
                    <div style="margin-top: 16px; padding: 16px; background: #fafafa; border-radius: 8px; border: 1px solid #f0f0f0;">
                        <label style="font-size: 12px; color: #777; font-weight: 600; text-transform: uppercase;">Description</label>
                        <p style="margin-top: 6px; color: #444; font-size: 14px; line-height: 1.5;">${c.description || 'No description provided.'}</p>
                    </div>
                `;
            }
            if (detailsCard) detailsCard.style.display = 'block';
            window.scrollTo({ top: detailsCard.offsetTop - 100, behavior: 'smooth' });
        } else {
            alert(data.message || 'Campaign details not found.');
        }
    } catch (error) {
        console.error('Error fetching campaign details:', error);
        alert('Unable to connect to server.');
    }
}

/**
 * View Campaign Participants (GET /api/campaigns/:id/participants)
 * 
 * @param {number} campaignId 
 */
async function viewCampaignParticipants(campaignId) {
    const token = localStorage.getItem('bbms_token');
    if (!token) return handleUnauthorized();

    const participantsCard = document.getElementById('participantsCard');
    const participantsContent = document.getElementById('participantsContent');

    if (participantsCard) participantsCard.style.display = 'block';
    if (participantsContent) {
        participantsContent.innerHTML = '<div class="empty-state">Loading campaign participants...</div>';
    }
    if (participantsCard) {
        window.scrollTo({ top: participantsCard.offsetTop - 100, behavior: 'smooth' });
    }

    try {
        const response = await fetch(`${API_BASE_URL}/api/campaigns/${campaignId}/participants`, {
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
            const participants = data.data;

            if (participantsContent) {
                if (participants.length === 0) {
                    participantsContent.innerHTML = '<div class="empty-state">No participants have registered for this campaign yet.</div>';
                } else {
                    participantsContent.innerHTML = `
                        <p style="font-size: 14px; font-weight: 600; margin-bottom: 12px; color: #333;">
                            Registered Participants for Campaign #CMP-${campaignId} (${participants.length} Total)
                        </p>
                        <div style="overflow-x: auto;">
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>Participant ID</th>
                                        <th>Donor Name</th>
                                        <th>Blood Group</th>
                                        <th>Contact Phone</th>
                                        <th>Joined Date</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${participants.map(p => `
                                        <tr>
                                            <td>#PART-${p.participant_id}</td>
                                            <td><strong>${p.donor_name}</strong></td>
                                            <td>${p.blood_group || 'N/A'}</td>
                                            <td>${p.donor_phone || 'N/A'}</td>
                                            <td>${formatDate(p.joined_at)}</td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>
                    `;
                }
            }
        } else if (response.status === 403) {
            if (participantsContent) participantsContent.innerHTML = '<div class="warning-notice">You are not authorized to view these participants.</div>';
        } else if (response.status === 404) {
            if (participantsContent) participantsContent.innerHTML = '<div class="warning-notice">Campaign or participant records not found.</div>';
        } else {
            const errorMsg = data.message || 'Unable to load participants. Please try again.';
            if (participantsContent) participantsContent.innerHTML = `<div class="warning-notice">${errorMsg}</div>`;
        }
    } catch (error) {
        console.error('Error fetching campaign participants:', error);
        if (participantsContent) participantsContent.innerHTML = '<div class="warning-notice">Unable to connect to the server. Please try again.</div>';
    }
}

// Make functions available globally for inline event handlers
window.updateCampaignStatus = updateCampaignStatus;
window.viewCampaignDetails = viewCampaignDetails;
window.viewCampaignParticipants = viewCampaignParticipants;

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

    // 3. Attach Create Campaign Form Listener
    const createCampaignForm = document.getElementById('createCampaignForm');
    if (createCampaignForm) {
        createCampaignForm.addEventListener('submit', (e) => handleCreateCampaign(e, token));
    }

    // 4. Fetch initial campaigns list
    fetchCampaigns(token);
});
