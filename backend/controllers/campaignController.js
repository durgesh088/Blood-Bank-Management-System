const pool = require('../config/db');

const validStatuses = ['UPCOMING', 'ONGOING', 'COMPLETED', 'CANCELLED'];

// 1. Create a new campaign (POST /api/campaigns)
const createCampaign = async (req, res) => {
  try {
    // Role check: Only HOSPITAL accounts can create campaigns
    if (req.user.role !== 'HOSPITAL') {
      return res.status(403).json({
        status: 'error',
        message: 'Forbidden: Only hospital accounts can create campaigns'
      });
    }

    const userId = req.user.user_id;

    // Verify hospital profile exists for this user_id
    const [hospitals] = await pool.query(
      'SELECT hospital_id FROM hospitals WHERE user_id = ?',
      [userId]
    );

    if (hospitals.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Hospital profile not found. Please create a hospital profile first.'
      });
    }

    const hospitalId = hospitals[0].hospital_id;
    const { campaign_name, campaign_date, location, description } = req.body;

    // Validate required fields
    if (!campaign_name || !campaign_date || !location) {
      return res.status(400).json({
        status: 'error',
        message: 'campaign_name, campaign_date, and location are required'
      });
    }

    // Insert new campaign record
    const [result] = await pool.query(
      `INSERT INTO campaigns (hospital_id, campaign_name, campaign_date, location, description, status)
       VALUES (?, ?, ?, ?, ?, 'UPCOMING')`,
      [hospitalId, campaign_name, campaign_date, location, description || null]
    );

    return res.status(201).json({
      status: 'success',
      message: 'Campaign created successfully',
      data: {
        campaign_id: result.insertId,
        hospital_id: hospitalId,
        campaign_name,
        campaign_date,
        location,
        description: description || null,
        status: 'UPCOMING'
      }
    });
  } catch (error) {
    console.error('Create campaign error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to create campaign'
    });
  }
};

// 2. Get all available campaigns (GET /api/campaigns)
const getCampaigns = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT 
        c.campaign_id,
        c.hospital_id,
        h.hospital_name,
        h.city,
        c.campaign_name,
        c.campaign_date,
        c.location,
        c.description,
        c.status,
        c.created_at
       FROM campaigns c
       JOIN hospitals h ON c.hospital_id = h.hospital_id
       ORDER BY c.campaign_date ASC`
    );

    return res.status(200).json({
      status: 'success',
      data: rows
    });
  } catch (error) {
    console.error('Fetch campaigns error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve campaigns'
    });
  }
};

// 3. Get campaign details by ID (GET /api/campaigns/:id)
const getCampaignById = async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id, 10);

    if (isNaN(campaignId)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid campaign_id parameter'
      });
    }

    const [rows] = await pool.query(
      `SELECT 
        c.campaign_id,
        c.hospital_id,
        h.hospital_name,
        h.city,
        h.address AS hospital_address,
        u.phone AS hospital_phone,
        c.campaign_name,
        c.campaign_date,
        c.location,
        c.description,
        c.status,
        c.created_at
       FROM campaigns c
       JOIN hospitals h ON c.hospital_id = h.hospital_id
       JOIN users u ON h.user_id = u.user_id
       WHERE c.campaign_id = ?`,
      [campaignId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Campaign not found'
      });
    }

    return res.status(200).json({
      status: 'success',
      data: rows[0]
    });
  } catch (error) {
    console.error('Fetch campaign by ID error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve campaign details'
    });
  }
};

// 4. Update campaign status (PUT /api/campaigns/:id/status)
const updateCampaignStatus = async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id, 10);
    const { status } = req.body;

    if (isNaN(campaignId)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid campaign_id parameter'
      });
    }

    if (!status || !validStatuses.includes(status.toUpperCase())) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid status. Must be one of: UPCOMING, ONGOING, COMPLETED, CANCELLED'
      });
    }

    const formattedStatus = status.toUpperCase();

    // Fetch existing campaign, current status, and associated hospital user_id
    const [rows] = await pool.query(
      `SELECT c.campaign_id, c.hospital_id, c.status, h.user_id 
       FROM campaigns c 
       JOIN hospitals h ON c.hospital_id = h.hospital_id 
       WHERE c.campaign_id = ?`,
      [campaignId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Campaign not found'
      });
    }

    const campaign = rows[0];

    // Authorization check: HOSPITAL can only update their own campaign (ADMIN can update any)
    if (req.user.role === 'HOSPITAL' && campaign.user_id !== req.user.user_id) {
      return res.status(403).json({
        status: 'error',
        message: 'Forbidden: You are not authorized to update this campaign'
      });
    }

    if (req.user.role !== 'HOSPITAL' && req.user.role !== 'ADMIN') {
      return res.status(403).json({
        status: 'error',
        message: 'Forbidden: Insufficient permissions to update campaign status'
      });
    }

    const currentStatus = campaign.status;

    // Terminal states check (locked for all roles)
    if (currentStatus === 'COMPLETED' || currentStatus === 'CANCELLED') {
      return res.status(409).json({
        status: 'error',
        message: `Invalid campaign status transition: ${currentStatus} campaigns cannot be modified.`
      });
    }

    if (currentStatus === formattedStatus) {
      return res.status(409).json({
        status: 'error',
        message: `Campaign is already in status ${currentStatus}.`
      });
    }

    // Role-based state transition enforcement:
    // ADMIN: Can only perform emergency CANCELLED status transition on UPCOMING or ONGOING campaigns.
    // HOSPITAL: Controls normal execution lifecycle (UPCOMING -> ONGOING, ONGOING -> COMPLETED).
    if (req.user.role === 'ADMIN') {
      if ((currentStatus === 'UPCOMING' || currentStatus === 'ONGOING') && formattedStatus === 'CANCELLED') {
        // Allowed Admin Emergency Cancellation
      } else {
        return res.status(403).json({
          status: 'error',
          message: `Forbidden: System Admin can only perform emergency cancellation on UPCOMING or ONGOING campaigns. Transition from ${currentStatus} to ${formattedStatus} is not permitted for Admin.`
        });
      }
    } else if (req.user.role === 'HOSPITAL') {
      const hospitalAllowed = {
        'UPCOMING': ['ONGOING'],
        'ONGOING': ['COMPLETED']
      };
      const validNext = hospitalAllowed[currentStatus] || [];
      if (!validNext.includes(formattedStatus)) {
        return res.status(400).json({
          status: 'error',
          message: `Invalid campaign status transition: Hospital cannot change campaign status from ${currentStatus} to ${formattedStatus}.`
        });
      }
    } else {
      return res.status(403).json({
        status: 'error',
        message: 'Forbidden: Donors and unauthorized roles cannot modify campaign status'
      });
    }

    // Update campaign status
    await pool.query(
      'UPDATE campaigns SET status = ? WHERE campaign_id = ?',
      [formattedStatus, campaignId]
    );

    return res.status(200).json({
      status: 'success',
      message: 'Campaign status updated successfully',
      data: {
        campaign_id: campaignId,
        status: formattedStatus
      }
    });
  } catch (error) {
    console.error('Update campaign status error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to update campaign status'
    });
  }
};

// 5. Register donor for a campaign (POST /api/campaigns/:id/participants)
const registerCampaignParticipant = async (req, res) => {
  try {
    // Only users with role DONOR allowed to participate
    if (req.user.role !== 'DONOR') {
      return res.status(403).json({
        status: 'error',
        message: 'Forbidden: Only donors can register for a campaign'
      });
    }

    const campaignId = parseInt(req.params.id, 10);
    if (isNaN(campaignId)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid campaign_id parameter'
      });
    }

    const userId = req.user.user_id;

    // Verify donor profile exists
    const [donors] = await pool.query(
      'SELECT donor_id FROM donors WHERE user_id = ?',
      [userId]
    );

    if (donors.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Donor profile not found. Please create a donor profile first.'
      });
    }

    const donorId = donors[0].donor_id;

    // Verify campaign exists
    const [campaigns] = await pool.query(
      'SELECT campaign_id, status FROM campaigns WHERE campaign_id = ?',
      [campaignId]
    );

    if (campaigns.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Campaign not found'
      });
    }

    const targetCampaign = campaigns[0];
    if (targetCampaign.status === 'COMPLETED' || targetCampaign.status === 'CANCELLED') {
      return res.status(400).json({
        status: 'error',
        message: `Registration is closed for ${targetCampaign.status} campaigns.`
      });
    }

    // Check for duplicate participation
    const [existing] = await pool.query(
      'SELECT participant_id FROM campaign_participants WHERE campaign_id = ? AND donor_id = ?',
      [campaignId, donorId]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        status: 'error',
        message: 'Donor is already registered for this campaign'
      });
    }

    // Insert participant record
    const [result] = await pool.query(
      'INSERT INTO campaign_participants (campaign_id, donor_id) VALUES (?, ?)',
      [campaignId, donorId]
    );

    return res.status(201).json({
      status: 'success',
      message: 'Registered for campaign successfully',
      data: {
        participant_id: result.insertId,
        campaign_id: campaignId,
        donor_id: donorId
      }
    });
  } catch (error) {
    console.error('Register campaign participant error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to register for campaign'
    });
  }
};

// 6. Get participants for a campaign (GET /api/campaigns/:id/participants)
const getCampaignParticipants = async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id, 10);
    if (isNaN(campaignId)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid campaign_id parameter'
      });
    }

    // Verify campaign exists
    const [campaigns] = await pool.query(
      'SELECT campaign_id FROM campaigns WHERE campaign_id = ?',
      [campaignId]
    );

    if (campaigns.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Campaign not found'
      });
    }

    // Fetch participants without sensitive authentication data
    const [rows] = await pool.query(
      `SELECT 
        cp.participant_id,
        cp.campaign_id,
        cp.donor_id,
        u.full_name AS donor_name,
        u.phone AS donor_phone,
        d.blood_group,
        cp.joined_at
       FROM campaign_participants cp
       JOIN donors d ON cp.donor_id = d.donor_id
       JOIN users u ON d.user_id = u.user_id
       WHERE cp.campaign_id = ?
       ORDER BY cp.joined_at ASC`,
      [campaignId]
    );

    return res.status(200).json({
      status: 'success',
      data: rows
    });
  } catch (error) {
    console.error('Fetch campaign participants error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve campaign participants'
    });
  }
};

// 7. Get campaigns registered by current donor (GET /api/campaigns/my-registrations)
const getMyCampaignRegistrations = async (req, res) => {
  try {
    if (req.user.role !== 'DONOR') {
      return res.status(403).json({
        status: 'error',
        message: 'Forbidden: Only donors can fetch campaign registrations'
      });
    }

    const userId = req.user.user_id;
    const [donors] = await pool.query(
      'SELECT donor_id FROM donors WHERE user_id = ?',
      [userId]
    );

    if (donors.length === 0) {
      return res.status(200).json({
        status: 'success',
        data: []
      });
    }

    const donorId = donors[0].donor_id;

    const [rows] = await pool.query(
      'SELECT campaign_id FROM campaign_participants WHERE donor_id = ?',
      [donorId]
    );

    const registeredIds = rows.map(r => r.campaign_id);

    return res.status(200).json({
      status: 'success',
      data: registeredIds
    });
  } catch (error) {
    console.error('Fetch my campaign registrations error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve campaign registrations'
    });
  }
};

module.exports = {
  createCampaign,
  getCampaigns,
  getCampaignById,
  updateCampaignStatus,
  registerCampaignParticipant,
  getCampaignParticipants,
  getMyCampaignRegistrations
};
