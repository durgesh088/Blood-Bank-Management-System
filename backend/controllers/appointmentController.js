const pool = require('../config/db');

const validStatuses = ['SCHEDULED', 'COMPLETED', 'CANCELLED'];

// 1. Book an appointment (POST /api/appointments)
const createAppointment = async (req, res) => {
  try {
    // Only users with role DONOR allowed to book appointments
    if (req.user.role !== 'DONOR') {
      return res.status(403).json({
        status: 'error',
        message: 'Forbidden: Only donors can book an appointment'
      });
    }

    const userId = req.user.user_id;

    // Fetch donor_id for this user_id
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
    const { appointment_date, appointment_time, location } = req.body;

    // Validate required fields
    if (!appointment_date || !appointment_time || !location) {
      return res.status(400).json({
        status: 'error',
        message: 'appointment_date, appointment_time, and location are required'
      });
    }

    // Prevent duplicate active appointment for the same donor at the exact same date and time
    const [existing] = await pool.query(
      `SELECT appointment_id FROM appointments 
       WHERE donor_id = ? AND appointment_date = ? AND appointment_time = ? AND status != 'CANCELLED'`,
      [donorId, appointment_date, appointment_time]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        status: 'error',
        message: 'An active appointment is already scheduled for this date and time'
      });
    }

    // Insert new appointment record
    const [result] = await pool.query(
      `INSERT INTO appointments (donor_id, appointment_date, appointment_time, location, status)
       VALUES (?, ?, ?, ?, 'SCHEDULED')`,
      [donorId, appointment_date, appointment_time, location]
    );

    return res.status(201).json({
      status: 'success',
      message: 'Appointment booked successfully',
      data: {
        appointment_id: result.insertId,
        donor_id: donorId,
        appointment_date,
        appointment_time,
        location,
        status: 'SCHEDULED'
      }
    });
  } catch (error) {
    console.error('Create appointment error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to book appointment'
    });
  }
};

// 2. Get authenticated donor's appointment history (GET /api/appointments/my)
const getMyAppointments = async (req, res) => {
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
        appointment_id,
        donor_id,
        appointment_date,
        appointment_time,
        location,
        status,
        created_at
       FROM appointments
       WHERE donor_id = ?
       ORDER BY appointment_date DESC, appointment_time DESC`,
      [donorId]
    );

    return res.status(200).json({
      status: 'success',
      data: rows
    });
  } catch (error) {
    console.error('Fetch my appointments error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve appointment history'
    });
  }
};

// 3. Get all appointments (GET /api/appointments)
const getAppointments = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const userRole = req.user.role;

    let query = `
      SELECT 
        a.appointment_id,
        a.donor_id,
        u.full_name AS donor_name,
        u.email AS donor_email,
        u.phone AS donor_phone,
        d.blood_group,
        a.appointment_date,
        a.appointment_time,
        a.location,
        a.status,
        a.created_at
      FROM appointments a
      JOIN donors d ON a.donor_id = d.donor_id
      JOIN users u ON d.user_id = u.user_id
    `;
    const queryParams = [];

    // If logged-in user is a DONOR, filter appointments by that donor
    if (userRole === 'DONOR') {
      const [donors] = await pool.query(
        'SELECT donor_id FROM donors WHERE user_id = ?',
        [userId]
      );

      if (donors.length > 0) {
        query += ' WHERE a.donor_id = ?';
        queryParams.push(donors[0].donor_id);
      }
    }

    query += ' ORDER BY a.appointment_date DESC, a.appointment_time DESC';

    const [rows] = await pool.query(query, queryParams);

    return res.status(200).json({
      status: 'success',
      data: rows
    });
  } catch (error) {
    console.error('Fetch appointments error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve appointments'
    });
  }
};

// 4. Update appointment status (PUT /api/appointments/:id/status)
const updateAppointmentStatus = async (req, res) => {
  try {
    const appointmentId = parseInt(req.params.id, 10);
    const { status } = req.body;

    if (isNaN(appointmentId)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid appointment_id parameter'
      });
    }

    if (!status || !validStatuses.includes(status.toUpperCase())) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid or missing status. Must be one of: SCHEDULED, COMPLETED, CANCELLED'
      });
    }

    const formattedStatus = status.toUpperCase();

    // Fetch existing appointment and associated donor user_id
    const [rows] = await pool.query(
      `SELECT a.appointment_id, a.donor_id, d.user_id, a.status 
       FROM appointments a 
       JOIN donors d ON a.donor_id = d.donor_id 
       WHERE a.appointment_id = ?`,
      [appointmentId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Appointment not found'
      });
    }

    const appointment = rows[0];

    // Authorization check: DONOR can only update their own appointment and CANNOT mark as COMPLETED
    if (req.user.role === 'DONOR') {
      if (appointment.user_id !== req.user.user_id) {
        return res.status(403).json({
          status: 'error',
          message: 'Forbidden: You are not authorized to update this appointment'
        });
      }
      if (formattedStatus === 'COMPLETED') {
        return res.status(403).json({
          status: 'error',
          message: 'Forbidden: Donors cannot mark appointments as COMPLETED. Donations must be verified by hospital/admin staff.'
        });
      }
    }

    const previousStatus = appointment.status;

    // Strict Appointment State Machine Dictionary:
    // SCHEDULED -> COMPLETED, CANCELLED
    // COMPLETED -> (terminal locked state)
    // CANCELLED -> (terminal locked state)
    const allowedTransitions = {
      'SCHEDULED': ['COMPLETED', 'CANCELLED'],
      'COMPLETED': [],
      'CANCELLED': []
    };

    if (previousStatus === formattedStatus) {
      return res.status(409).json({
        status: 'error',
        message: `Appointment is already in status ${previousStatus}.`
      });
    }

    const validNextStatuses = allowedTransitions[previousStatus] || [];
    if (!validNextStatuses.includes(formattedStatus)) {
      if (previousStatus === 'COMPLETED' || previousStatus === 'CANCELLED') {
        return res.status(409).json({
          status: 'error',
          message: `Invalid appointment status transition: ${previousStatus} appointments cannot be modified.`
        });
      }
      return res.status(400).json({
        status: 'error',
        message: `Invalid appointment status transition from ${previousStatus} to ${formattedStatus}.`
      });
    }

    // Update appointment status in database
    await pool.query(
      'UPDATE appointments SET status = ? WHERE appointment_id = ?',
      [formattedStatus, appointmentId]
    );

    // If status is updated to COMPLETED and was not previously COMPLETED, record verified donation & update inventory
    if (formattedStatus === 'COMPLETED' && previousStatus !== 'COMPLETED') {
      const [donorRows] = await pool.query(
        'SELECT blood_group FROM donors WHERE donor_id = ?',
        [appointment.donor_id]
      );
      const donorBloodGroup = donorRows.length > 0 ? donorRows[0].blood_group : 'O+';
      const todayDate = new Date().toISOString().split('T')[0];

      // Record verified donation
      await pool.query(
        `INSERT INTO donations (donor_id, blood_group, quantity, donation_date, status)
         VALUES (?, ?, 1, ?, 'COMPLETED')`,
        [appointment.donor_id, donorBloodGroup, todayDate]
      );

      // Increase blood inventory stock
      await pool.query(
        `UPDATE blood_inventory 
         SET units_available = units_available + 1, last_updated = CURRENT_TIMESTAMP 
         WHERE blood_group = ?`,
        [donorBloodGroup]
      );
    }

    return res.status(200).json({
      status: 'success',
      message: 'Appointment status updated successfully',
      data: {
        appointment_id: appointmentId,
        status: formattedStatus
      }
    });
  } catch (error) {
    console.error('Update appointment status error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to update appointment status'
    });
  }
};

module.exports = {
  createAppointment,
  getMyAppointments,
  getAppointments,
  updateAppointmentStatus
};
