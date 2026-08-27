const bcrypt = require('bcryptjs');
const pool = require('../config/db');

// 1. Get all system users (GET /api/admin/users)
const getAdminUsers = async (req, res) => {
  try {
    // Role Authorization Guard: Only ADMIN role allowed
    if (req.user.role !== 'ADMIN') {
      return res.status(403).json({
        status: 'error',
        message: 'Forbidden: Insufficient permissions to access admin user list'
      });
    }

    const { role } = req.query;
    let query = `SELECT user_id, full_name, email, role, phone, created_at FROM users`;
    const queryParams = [];

    if (role && ['ADMIN', 'DONOR', 'HOSPITAL'].includes(role.toUpperCase())) {
      query += ` WHERE role = ?`;
      queryParams.push(role.toUpperCase());
    }

    query += ` ORDER BY user_id DESC`;

    const [rows] = await pool.query(query, queryParams);

    return res.status(200).json({
      status: 'success',
      data: rows
    });
  } catch (error) {
    console.error('Fetch system users error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve system user list'
    });
  }
};

// 2. Create a new ADMIN user (POST /api/admin/users)
const createAdminUser = async (req, res) => {
  try {
    // Role Authorization Guard: Only ADMIN role allowed to create another admin
    if (req.user.role !== 'ADMIN') {
      return res.status(403).json({
        status: 'error',
        message: 'Forbidden: Only authenticated administrators can create new admin accounts'
      });
    }

    const { full_name, email, password, phone } = req.body;

    if (!full_name || !email || !password) {
      return res.status(400).json({
        status: 'error',
        message: 'full_name, email, and password are required'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        status: 'error',
        message: 'Password must be at least 6 characters long'
      });
    }

    const [existingUsers] = await pool.query(
      'SELECT user_id FROM users WHERE email = ?',
      [email.trim()]
    );

    if (existingUsers.length > 0) {
      return res.status(409).json({
        status: 'error',
        message: 'Email already registered'
      });
    }

    const password_hash = await bcrypt.hash(password, 10);
    const adminPhone = phone && phone.trim() ? phone.trim() : '9000000000';

    const [result] = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, role, phone)
       VALUES (?, ?, ?, 'ADMIN', ?)`,
      [full_name.trim(), email.trim(), password_hash, adminPhone]
    );

    const [newAdminRows] = await pool.query(
      `SELECT user_id, full_name, email, role, phone, created_at
       FROM users WHERE user_id = ?`,
      [result.insertId]
    );

    return res.status(201).json({
      status: 'success',
      message: 'Admin account created successfully',
      data: newAdminRows[0]
    });
  } catch (error) {
    console.error('Create admin user error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to create admin user'
    });
  }
};

// 3. Delete a user account (DELETE /api/admin/users/:userId)
const deleteUser = async (req, res) => {
  try {
    // 1. Authorization check: Only ADMIN role allowed
    if (req.user.role !== 'ADMIN') {
      return res.status(403).json({
        status: 'error',
        message: 'Forbidden: Insufficient permissions. Only administrators can delete user accounts.'
      });
    }

    const targetUserId = parseInt(req.params.userId, 10);
    if (isNaN(targetUserId)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid userId parameter'
      });
    }

    // 2. Self-deletion protection: Admin cannot delete their own account
    if (targetUserId === req.user.user_id) {
      return res.status(400).json({
        status: 'error',
        message: 'Self-deletion forbidden: You cannot delete your own administrator account.'
      });
    }

    // 3. Fetch target user record
    const [userRows] = await pool.query(
      'SELECT user_id, full_name, email, role FROM users WHERE user_id = ?',
      [targetUserId]
    );

    if (userRows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'User account not found'
      });
    }

    const targetUser = userRows[0];

    // 4. Last admin protection: Cannot delete the last remaining administrator
    if (targetUser.role === 'ADMIN') {
      const [adminCountRows] = await pool.query(
        "SELECT COUNT(*) AS count FROM users WHERE role = 'ADMIN'"
      );
      if (adminCountRows[0].count <= 1) {
        return res.status(409).json({
          status: 'error',
          message: 'Cannot delete the last remaining administrator account.'
        });
      }
    }

    // 5. ATOMIC DATABASE TRANSACTION FOR CLEAN DELETION
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      if (targetUser.role === 'DONOR') {
        const [donorRows] = await connection.query(
          'SELECT donor_id FROM donors WHERE user_id = ?',
          [targetUserId]
        );

        if (donorRows.length > 0) {
          const donorId = donorRows[0].donor_id;
          // Delete dependent donor records
          await connection.query('DELETE FROM campaign_participants WHERE donor_id = ?', [donorId]);
          await connection.query('DELETE FROM appointments WHERE donor_id = ?', [donorId]);
          await connection.query('DELETE FROM donations WHERE donor_id = ?', [donorId]);
          // Delete donor profile
          await connection.query('DELETE FROM donors WHERE user_id = ?', [targetUserId]);
        }
      } else if (targetUser.role === 'HOSPITAL') {
        const [hospRows] = await connection.query(
          'SELECT hospital_id FROM hospitals WHERE user_id = ?',
          [targetUserId]
        );

        if (hospRows.length > 0) {
          const hospitalId = hospRows[0].hospital_id;
          // Delete campaign participants for all campaigns owned by hospital
          await connection.query(
            'DELETE FROM campaign_participants WHERE campaign_id IN (SELECT campaign_id FROM campaigns WHERE hospital_id = ?)',
            [hospitalId]
          );
          // Delete hospital campaigns
          await connection.query('DELETE FROM campaigns WHERE hospital_id = ?', [hospitalId]);
          // Delete hospital blood requests
          await connection.query('DELETE FROM blood_requests WHERE hospital_id = ?', [hospitalId]);
          // Delete hospital profile
          await connection.query('DELETE FROM hospitals WHERE user_id = ?', [targetUserId]);
        }
      }

      // Delete user notifications
      await connection.query('DELETE FROM notifications WHERE user_id = ?', [targetUserId]);

      // Delete main user record
      await connection.query('DELETE FROM users WHERE user_id = ?', [targetUserId]);

      await connection.commit();
      connection.release();

      return res.status(200).json({
        status: 'success',
        message: `User account #${targetUserId} (${targetUser.role}) deleted successfully.`
      });
    } catch (transactionError) {
      await connection.rollback();
      connection.release();
      console.error('User deletion transaction failed:', transactionError);
      return res.status(500).json({
        status: 'error',
        message: 'Failed to delete user account due to a database transaction error.'
      });
    }

  } catch (error) {
    console.error('Delete user error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Server error occurred while attempting user deletion.'
    });
  }
};

module.exports = {
  getAdminUsers,
  createAdminUser,
  deleteUser
};
