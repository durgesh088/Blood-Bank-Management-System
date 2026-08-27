const pool = require('../config/db');

const getDonorProfile = async (req, res) => {
  try {
    // Only users with role DONOR allowed
    if (req.user.role !== 'DONOR') {
      return res.status(403).json({
        status: 'error',
        message: 'Forbidden: Only donor accounts can access this profile'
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
        d.donor_id,
        d.blood_group,
        d.date_of_birth,
        d.gender,
        d.address,
        d.last_donation_date,
        d.eligibility_status,
        d.created_at AS donor_created_at
       FROM users u
       JOIN donors d ON u.user_id = d.user_id
       WHERE u.user_id = ?`,
      [userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Donor profile not found'
      });
    }

    const donor = rows[0];

    return res.status(200).json({
      status: 'success',
      data: {
        user_id: donor.user_id,
        full_name: donor.full_name,
        email: donor.email,
        role: donor.role,
        phone: donor.phone,
        donor_id: donor.donor_id,
        blood_group: donor.blood_group,
        date_of_birth: donor.date_of_birth,
        gender: donor.gender,
        address: donor.address,
        last_donation_date: donor.last_donation_date,
        eligibility_status: donor.eligibility_status,
        created_at: donor.donor_created_at
      }
    });
  } catch (error) {
    console.error('Fetch donor profile error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve donor profile'
    });
  }
};

const createDonorProfile = async (req, res) => {
  try {
    // Only users with role DONOR allowed
    if (req.user.role !== 'DONOR') {
      return res.status(403).json({
        status: 'error',
        message: 'Forbidden: Only donors can create a donor profile'
      });
    }

    const userId = req.user.user_id;
    const { blood_group, date_of_birth, gender, address } = req.body;

    // Validate presence of required fields
    if (!blood_group || !date_of_birth || !gender || !address) {
      return res.status(400).json({
        status: 'error',
        message: 'All fields (blood_group, date_of_birth, gender, address) are required'
      });
    }

    // Validate Date of Birth & Calculate Exact Age (Timezone-safe component parsing)
    const dobParts = date_of_birth.toString().split('T')[0].split('-');
    if (dobParts.length !== 3) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid date of birth format.'
      });
    }

    const bYear = parseInt(dobParts[0], 10);
    const bMonth = parseInt(dobParts[1], 10) - 1;
    const bDay = parseInt(dobParts[2], 10);

    if (isNaN(bYear) || isNaN(bMonth) || isNaN(bDay) || bMonth < 0 || bMonth > 11 || bDay < 1 || bDay > 31) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid date of birth format.'
      });
    }

    const now = new Date();
    const todayYear = now.getFullYear();
    const todayMonth = now.getMonth();
    const todayDay = now.getDate();

    if (bYear > todayYear || (bYear === todayYear && bMonth > todayMonth) || (bYear === todayYear && bMonth === todayMonth && bDay > todayDay)) {
      return res.status(400).json({
        status: 'error',
        message: 'Date of birth cannot be in the future.'
      });
    }

    let age = todayYear - bYear;
    const monthDiff = todayMonth - bMonth;
    if (monthDiff < 0 || (monthDiff === 0 && todayDay < bDay)) {
      age--;
    }

    if (age < 18) {
      return res.status(400).json({
        status: 'error',
        message: 'You must be at least 18 years old to register as a donor.'
      });
    }

    // Check if donor profile already exists for this user_id
    const [existing] = await pool.query(
      'SELECT donor_id FROM donors WHERE user_id = ?',
      [userId]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        status: 'error',
        message: 'Donor profile already exists'
      });
    }

    // Insert donor profile into donors table
    const [result] = await pool.query(
      `INSERT INTO donors (user_id, blood_group, date_of_birth, gender, address)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, blood_group, date_of_birth, gender, address]
    );

    return res.status(201).json({
      status: 'success',
      message: 'Donor profile created successfully',
      donor_id: result.insertId,
      user_id: userId,
      blood_group,
      date_of_birth,
      gender,
      address,
      eligibility_status: 'ELIGIBLE'
    });
  } catch (error) {
    console.error('Create donor profile error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to create donor profile'
    });
  }
};

module.exports = {
  getDonorProfile,
  createDonorProfile
};
