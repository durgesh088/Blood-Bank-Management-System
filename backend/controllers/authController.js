const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const register = async (req, res) => {
    try {
        const {
            full_name,
            email,
            password,
            role,
            phone,
            date_of_birth
        } = req.body;

        // Check required fields
        if (!full_name || !email || !password || !role || !phone) {
            return res.status(400).json({
                status: 'error',
                message: 'All fields are required'
            });
        }

        // Only these roles can register through the public API
        if (!['DONOR', 'HOSPITAL'].includes(role)) {
            return res.status(400).json({
                status: 'error',
                message: 'Invalid registration role'
            });
        }

        if (!date_of_birth || !date_of_birth.toString().trim()) {
            return res.status(400).json({
                status: 'error',
                message: 'Date of birth is required.'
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

        // Check if birthdate is in the future
        if (bYear > todayYear || (bYear === todayYear && bMonth > todayMonth) || (bYear === todayYear && bMonth === todayMonth && bDay > todayDay)) {
            return res.status(400).json({
                status: 'error',
                message: 'Date of birth cannot be in the future.'
            });
        }

        // Calculate exact age
        let age = todayYear - bYear;
        const monthDiff = todayMonth - bMonth;
        if (monthDiff < 0 || (monthDiff === 0 && todayDay < bDay)) {
            age--;
        }

        if (age < 18) {
            if (role === 'DONOR') {
                return res.status(400).json({
                    status: 'error',
                    message: 'You must be at least 18 years old to register as a donor.'
                });
            } else if (role === 'HOSPITAL') {
                return res.status(400).json({
                    status: 'error',
                    message: 'You must be at least 18 years old to register as a hospital administrator.'
                });
            } else {
                return res.status(400).json({
                    status: 'error',
                    message: 'You must be at least 18 years old to register.'
                });
            }
        }

        // Check whether email already exists
        const [existingUsers] = await pool.query(
            'SELECT user_id FROM users WHERE email = ?',
            [email]
        );

        if (existingUsers.length > 0) {
            return res.status(409).json({
                status: 'error',
                message: 'Email already registered'
            });
        }

        // Hash password
        const password_hash = await bcrypt.hash(password, 10);

        // Create user
        const [result] = await pool.query(
            `INSERT INTO users
       (full_name, email, password_hash, role, phone)
       VALUES (?, ?, ?, ?, ?)`,
            [full_name, email, password_hash, role, phone]
        );

        res.status(201).json({
            status: 'success',
            message: 'User registered successfully',
            user: {
                user_id: result.insertId,
                full_name,
                email,
                role,
                phone
            }
        });

    } catch (error) {
        console.error('Registration error:', error);

        res.status(500).json({
            status: 'error',
            message: 'Registration failed'
        });
    }
};


const login = async (req, res) => {
    try {
        const {
            email,
            password
        } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                status: 'error',
                message: 'Email and password are required'
            });
        }

        // Find user
        const [users] = await pool.query(
            `SELECT user_id, full_name, email, password_hash, role, phone
       FROM users
       WHERE email = ?`,
            [email]
        );

        if (users.length === 0) {
            return res.status(401).json({
                status: 'error',
                message: 'Invalid email or password'
            });
        }

        const user = users[0];

        // Compare password
        const passwordMatch = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatch) {
            return res.status(401).json({
                status: 'error',
                message: 'Invalid email or password'
            });
        }

        // Create JWT
        const token = jwt.sign(
            {
                user_id: user.user_id,
                role: user.role,
                email: user.email
            },
            process.env.JWT_SECRET,
            {
                expiresIn: '1d'
            }
        );

        res.status(200).json({
            status: 'success',
            message: 'Login successful',
            token,
            user: {
                user_id: user.user_id,
                full_name: user.full_name,
                email: user.email,
                role: user.role,
                phone: user.phone
            }
        });

    } catch (error) {
        console.error('Login error:', error);

        res.status(500).json({
            status: 'error',
            message: 'Login failed'
        });
    }
};


module.exports = {
    register,
    login
};