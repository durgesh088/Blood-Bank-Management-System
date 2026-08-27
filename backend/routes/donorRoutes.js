const express = require('express');
const { getDonorProfile, createDonorProfile } = require('../controllers/donorController');
const authenticateToken = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/profile', authenticateToken, getDonorProfile);
router.post('/profile', authenticateToken, createDonorProfile);

module.exports = router;
