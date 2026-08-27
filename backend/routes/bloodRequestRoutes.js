const express = require('express');
const { createBloodRequest, getBloodRequests, updateBloodRequestStatus } = require('../controllers/bloodRequestController');
const authenticateToken = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/', authenticateToken, createBloodRequest);
router.get('/', authenticateToken, getBloodRequests);
router.put('/:id/status', authenticateToken, updateBloodRequestStatus);

module.exports = router;
