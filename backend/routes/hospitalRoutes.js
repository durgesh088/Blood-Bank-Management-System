const express = require('express');
const { getHospitalProfile, createHospitalProfile } = require('../controllers/hospitalController');
const authenticateToken = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/profile', authenticateToken, getHospitalProfile);
router.post('/profile', authenticateToken, createHospitalProfile);

module.exports = router;
