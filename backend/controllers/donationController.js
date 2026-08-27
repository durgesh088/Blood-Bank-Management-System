const pool = require('../config/db');

const validBloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

// 1. Create a verified donation record (POST /api/donations)
// Restricted to ADMIN & HOSPITAL roles only. DONOR role is forbidden.
const createDonation = async (req, res) => {
  try {
    // Role Authorization Check: DONOR is explicitly forbidden from creating donation records
    if (req.user.role === 'DONOR') {
      return res.status(403).json({
        status: 'error',
        message: 'Forbidden: Donors are not allowed to record completed donation records directly. Donations must be verified and recorded by authorized staff/admin.'
      });
    }

    if (req.user.role !== 'ADMIN' && req.user.role !== 'HOSPITAL') {
      return res.status(403).json({
        status: 'error',
        message: 'Forbidden: Insufficient permissions to record verified donations'
      });
    }

    const { donor_id, blood_group, quantity, donation_date, status } = req.body;

    const targetDonorId = parseInt(donor_id, 10);
    if (!targetDonorId || isNaN(targetDonorId)) {
      return res.status(400).json({
        status: 'error',
        message: 'donor_id is required and must be a valid integer'
      });
    }

    // Verify donor exists
    const [donors] = await pool.query(
      'SELECT donor_id, blood_group FROM donors WHERE donor_id = ?',
      [targetDonorId]
    );

    if (donors.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Donor profile not found for the specified donor_id'
      });
    }

    const donorProfileGroup = donors[0].blood_group;
    const selectedBloodGroup = (blood_group || donorProfileGroup || '').toUpperCase();

    if (!validBloodGroups.includes(selectedBloodGroup)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid blood_group. Must be one of: A+, A-, B+, B-, AB+, AB-, O+, O-'
      });
    }

    const parsedQuantity = parseInt(quantity || 1, 10);
    if (isNaN(parsedQuantity) || parsedQuantity <= 0) {
      return res.status(400).json({
        status: 'error',
        message: 'quantity must be a positive integer'
      });
    }

    const recordDate = donation_date || new Date().toISOString().split('T')[0];
    const recordStatus = status ? status.toUpperCase() : 'COMPLETED';

    // Insert verified donation record
    const [result] = await pool.query(
      `INSERT INTO donations (donor_id, blood_group, quantity, donation_date, status)
       VALUES (?, ?, ?, ?, ?)`,
      [targetDonorId, selectedBloodGroup, parsedQuantity, recordDate, recordStatus]
    );

    // If donation status is COMPLETED, update blood inventory stock automatically
    if (recordStatus === 'COMPLETED') {
      await pool.query(
        `UPDATE blood_inventory 
         SET units_available = units_available + ?, last_updated = CURRENT_TIMESTAMP 
         WHERE blood_group = ?`,
        [parsedQuantity, selectedBloodGroup]
      );
    }

    return res.status(201).json({
      status: 'success',
      message: 'Verified blood donation recorded successfully',
      data: {
        donation_id: result.insertId,
        donor_id: targetDonorId,
        blood_group: selectedBloodGroup,
        quantity: parsedQuantity,
        donation_date: recordDate,
        status: recordStatus
      }
    });
  } catch (error) {
    console.error('Create donation error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to record donation'
    });
  }
};

// 2. Get my donation history (GET /api/donations/my)
const getMyDonations = async (req, res) => {
  try {
    const userId = req.user.user_id;

    const [donors] = await pool.query(
      'SELECT donor_id FROM donors WHERE user_id = ?',
      [userId]
    );

    if (donors.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Donor profile not found'
      });
    }

    const donorId = donors[0].donor_id;

    const [rows] = await pool.query(
      `SELECT 
        dn.donation_id,
        dn.donor_id,
        dn.blood_group,
        dn.quantity,
        dn.donation_date,
        dn.status,
        dn.created_at
       FROM donations dn
       WHERE dn.donor_id = ? AND dn.status = 'COMPLETED'
       ORDER BY dn.donation_date DESC`,
      [donorId]
    );

    return res.status(200).json({
      status: 'success',
      data: rows
    });
  } catch (error) {
    console.error('Fetch my donations error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve donation history'
    });
  }
};

// 3. Get all donations (GET /api/donations)
const getDonations = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const userRole = req.user.role;

    let query = `
      SELECT 
        dn.donation_id,
        dn.donor_id,
        u.full_name AS donor_name,
        u.email AS donor_email,
        u.phone AS donor_phone,
        dn.blood_group,
        dn.quantity,
        dn.donation_date,
        dn.status,
        dn.created_at
      FROM donations dn
      JOIN donors d ON dn.donor_id = d.donor_id
      JOIN users u ON d.user_id = u.user_id
    `;
    const queryParams = [];

    // If logged-in user is a DONOR, filter donations by that donor
    if (userRole === 'DONOR') {
      const [donors] = await pool.query(
        'SELECT donor_id FROM donors WHERE user_id = ?',
        [userId]
      );

      if (donors.length > 0) {
        query += " WHERE dn.donor_id = ? AND dn.status = 'COMPLETED'";
        queryParams.push(donors[0].donor_id);
      }
    }

    query += ' ORDER BY dn.donation_date DESC';

    const [rows] = await pool.query(query, queryParams);

    return res.status(200).json({
      status: 'success',
      data: rows
    });
  } catch (error) {
    console.error('Fetch donations error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve donations'
    });
  }
};

module.exports = {
  createDonation,
  getMyDonations,
  getDonations
};
