const pool = require('../config/db');

const getHospitalProfile = async (req, res) => {
  try {
    // Only users with role HOSPITAL allowed
    if (req.user.role !== 'HOSPITAL') {
      return res.status(403).json({
        status: 'error',
        message: 'Forbidden: Only hospital accounts can access this profile'
      });
    }

    const userId = req.user.user_id;

    const [rows] = await pool.query(
      `SELECT 
        u.user_id,
        u.full_name,
        u.email,
        u.role,
        u.phone,
        h.hospital_id,
        h.hospital_name,
        h.license_number,
        h.address,
        h.city,
        h.created_at AS hospital_created_at
       FROM users u
       JOIN hospitals h ON u.user_id = h.user_id
       WHERE u.user_id = ?`,
      [userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Hospital profile not found'
      });
    }

    const hospital = rows[0];

    return res.status(200).json({
      status: 'success',
      data: {
        user_id: hospital.user_id,
        full_name: hospital.full_name,
        email: hospital.email,
        role: hospital.role,
        phone: hospital.phone,
        hospital_id: hospital.hospital_id,
        hospital_name: hospital.hospital_name,
        license_number: hospital.license_number,
        address: hospital.address,
        city: hospital.city,
        created_at: hospital.hospital_created_at
      }
    });
  } catch (error) {
    console.error('Fetch hospital profile error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve hospital profile'
    });
  }
};

const createHospitalProfile = async (req, res) => {
  try {
    // Only users with role HOSPITAL allowed
    if (req.user.role !== 'HOSPITAL') {
      return res.status(403).json({
        status: 'error',
        message: 'Forbidden: Only hospital accounts can create a hospital profile'
      });
    }

    const userId = req.user.user_id;
    const { hospital_name, license_number, address, city } = req.body;

    // Validate presence of required fields
    if (!hospital_name || !license_number || !address || !city) {
      return res.status(400).json({
        status: 'error',
        message: 'All fields (hospital_name, license_number, address, city) are required'
      });
    }

    // Check if hospital profile already exists for this user_id
    const [existing] = await pool.query(
      'SELECT hospital_id FROM hospitals WHERE user_id = ?',
      [userId]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        status: 'error',
        message: 'Hospital profile already exists'
      });
    }

    // Insert hospital profile into hospitals table
    const [result] = await pool.query(
      `INSERT INTO hospitals (user_id, hospital_name, license_number, address, city)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, hospital_name, license_number, address, city]
    );

    return res.status(201).json({
      status: 'success',
      message: 'Hospital profile created successfully',
      data: {
        hospital_id: result.insertId,
        user_id: userId,
        hospital_name,
        license_number,
        address,
        city
      }
    });
  } catch (error) {
    console.error('Create hospital profile error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to create hospital profile'
    });
  }
};

module.exports = {
  getHospitalProfile,
  createHospitalProfile
};
