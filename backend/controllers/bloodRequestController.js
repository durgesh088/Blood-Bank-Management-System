const pool = require('../config/db');

const validBloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const validUrgencies = ['NORMAL', 'URGENT', 'EMERGENCY'];

// 1. Create a blood request (POST /api/blood-requests)
const createBloodRequest = async (req, res) => {
  try {
    // 1. Role Authorization - Only users with role HOSPITAL allowed
    if (req.user.role !== 'HOSPITAL') {
      return res.status(403).json({
        status: 'error',
        message: 'Forbidden: Only hospital accounts can create blood requests'
      });
    }

    const userId = req.user.user_id;

    // 2. Fetch associated hospital_id for this user_id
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

    // 3. Input Extraction & Validation
    const { blood_group, quantity_requested, urgency } = req.body;

    if (!blood_group || !validBloodGroups.includes(blood_group)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid or missing blood_group. Must be one of: A+, A-, B+, B-, AB+, AB-, O+, O-'
      });
    }

    const parsedQuantity = parseInt(quantity_requested, 10);
    if (isNaN(parsedQuantity) || parsedQuantity <= 0) {
      return res.status(400).json({
        status: 'error',
        message: 'quantity_requested must be a positive integer'
      });
    }

    const requestUrgency = urgency ? urgency.toUpperCase() : 'NORMAL';
    if (!validUrgencies.includes(requestUrgency)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid urgency. Must be one of: NORMAL, URGENT, EMERGENCY'
      });
    }

    // 4. Insert into blood_requests table
    const [result] = await pool.query(
      `INSERT INTO blood_requests (hospital_id, blood_group, quantity_requested, urgency, status)
       VALUES (?, ?, ?, ?, 'PENDING')`,
      [hospitalId, blood_group, parsedQuantity, requestUrgency]
    );

    // 5. Return HTTP 201 Created response
    return res.status(201).json({
      status: 'success',
      message: 'Blood request created successfully',
      data: {
        request_id: result.insertId,
        hospital_id: hospitalId,
        blood_group,
        quantity_requested: parsedQuantity,
        urgency: requestUrgency,
        status: 'PENDING'
      }
    });
  } catch (error) {
    console.error('Create blood request error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to create blood request'
    });
  }
};

// 2. Get blood requests (GET /api/blood-requests)
const getBloodRequests = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const userRole = req.user.role;

    let query = `
      SELECT 
        br.request_id,
        br.hospital_id,
        h.hospital_name,
        h.city,
        h.address AS hospital_address,
        u.phone AS hospital_phone,
        br.blood_group,
        br.quantity_requested,
        br.urgency,
        br.status,
        br.request_date
      FROM blood_requests br
      JOIN hospitals h ON br.hospital_id = h.hospital_id
      JOIN users u ON h.user_id = u.user_id
    `;
    const queryParams = [];

    // If logged-in user is a HOSPITAL, return requests specific to their hospital_id
    if (userRole === 'HOSPITAL') {
      const [hospitals] = await pool.query(
        'SELECT hospital_id FROM hospitals WHERE user_id = ?',
        [userId]
      );

      if (hospitals.length === 0) {
        return res.status(404).json({
          status: 'error',
          message: 'Hospital profile not found'
        });
      }

      query += ' WHERE br.hospital_id = ?';
      queryParams.push(hospitals[0].hospital_id);
    }

    query += ' ORDER BY br.request_date DESC';

    const [rows] = await pool.query(query, queryParams);

    return res.status(200).json({
      status: 'success',
      data: rows
    });
  } catch (error) {
    console.error('Fetch blood requests error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve blood requests'
    });
  }
};

// 3. Update blood request status (PUT /api/blood-requests/:id/status)
// Allowed role: ADMIN only. Donors and Hospitals are forbidden.
const updateBloodRequestStatus = async (req, res) => {
  let connection;
  try {
    // Role Authorization Check: Only ADMIN role allowed to process blood requests
    if (req.user.role !== 'ADMIN') {
      return res.status(403).json({
        status: 'error',
        message: 'Forbidden: Only administrators can approve or reject blood requests'
      });
    }

    const requestId = parseInt(req.params.id, 10);
    const { status } = req.body;

    if (isNaN(requestId) || requestId <= 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid request_id parameter'
      });
    }

    if (!status || !['APPROVED', 'REJECTED'].includes(status.toUpperCase())) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid or missing status. Must be APPROVED or REJECTED'
      });
    }

    const targetStatus = status.toUpperCase();

    connection = await pool.getConnection();
    await connection.beginTransaction();

    // Fetch existing blood request record with row lock FOR UPDATE
    const [requests] = await connection.query(
      `SELECT request_id, hospital_id, blood_group, quantity_requested, status 
       FROM blood_requests 
       WHERE request_id = ? FOR UPDATE`,
      [requestId]
    );

    if (requests.length === 0) {
      await connection.rollback();
      connection.release();
      return res.status(404).json({
        status: 'error',
        message: 'Blood request not found'
      });
    }

    const requestRecord = requests[0];

    // Check if request has already been processed (prevent duplicate approval/rejection)
    if (requestRecord.status !== 'PENDING') {
      await connection.rollback();
      connection.release();
      return res.status(409).json({
        status: 'error',
        message: `This blood request has already been processed and is currently ${requestRecord.status}.`
      });
    }

    if (targetStatus === 'REJECTED') {
      // Update request status to REJECTED without modifying inventory
      await connection.query(
        'UPDATE blood_requests SET status = \'REJECTED\' WHERE request_id = ?',
        [requestId]
      );

      await connection.commit();
      connection.release();

      return res.status(200).json({
        status: 'success',
        message: 'Blood request rejected successfully',
        data: {
          request_id: requestId,
          status: 'REJECTED'
        }
      });
    }

    if (targetStatus === 'APPROVED') {
      const bloodGroup = requestRecord.blood_group;
      const quantityRequested = requestRecord.quantity_requested;

      // Lock and fetch current inventory for the requested blood group
      const [inventoryRows] = await connection.query(
        'SELECT inventory_id, units_available FROM blood_inventory WHERE blood_group = ? FOR UPDATE',
        [bloodGroup]
      );

      const availableUnits = inventoryRows.length > 0 ? inventoryRows[0].units_available : 0;

      // Verify sufficient inventory exists in backend before approval
      if (availableUnits < quantityRequested) {
        await connection.rollback();
        connection.release();
        return res.status(409).json({
          status: 'error',
          message: `Insufficient ${bloodGroup} blood available. Requested: ${quantityRequested} Unit(s), Available: ${availableUnits} Unit(s). Request cannot be approved.`
        });
      }

      // Deduct inventory stock
      await connection.query(
        `UPDATE blood_inventory 
         SET units_available = units_available - ?, last_updated = CURRENT_TIMESTAMP 
         WHERE blood_group = ?`,
        [quantityRequested, bloodGroup]
      );

      // Record inventory transaction for audit tracking
      await connection.query(
        `INSERT INTO inventory_transactions (blood_group, transaction_type, quantity, reference_id)
         VALUES (?, 'REQUEST', ?, ?)`,
        [bloodGroup, quantityRequested, requestId]
      );

      // Update blood request status to APPROVED
      await connection.query(
        'UPDATE blood_requests SET status = \'APPROVED\' WHERE request_id = ?',
        [requestId]
      );

      await connection.commit();
      connection.release();

      return res.status(200).json({
        status: 'success',
        message: 'Blood request approved successfully',
        data: {
          request_id: requestId,
          status: 'APPROVED',
          blood_group: bloodGroup,
          quantity_deducted: quantityRequested,
          remaining_inventory: availableUnits - quantityRequested
        }
      });
    }

  } catch (error) {
    if (connection) {
      await connection.rollback();
      connection.release();
    }
    console.error('Update blood request status error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to update blood request status'
    });
  }
};

module.exports = {
  createBloodRequest,
  getBloodRequests,
  updateBloodRequestStatus
};
