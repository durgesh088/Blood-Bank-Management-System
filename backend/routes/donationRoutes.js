const express = require('express');
const { createDonation, getMyDonations, getDonations } = require('../controllers/donationController');
const authenticateToken = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/', authenticateToken, createDonation);
router.get('/my', authenticateToken, getMyDonations);
router.get('/', authenticateToken, getDonations);

module.exports = router;
