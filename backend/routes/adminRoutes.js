const express = require('express');
const router = express.Router();
const authenticateToken = require('../middleware/authMiddleware');
const { getAdminUsers, createAdminUser, deleteUser } = require('../controllers/adminController');

router.get('/users', authenticateToken, getAdminUsers);
router.post('/users', authenticateToken, createAdminUser);
router.delete('/users/:userId', authenticateToken, deleteUser);

module.exports = router;
