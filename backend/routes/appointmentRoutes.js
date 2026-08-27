const express = require('express');
const {
  createAppointment,
  getMyAppointments,
  getAppointments,
  updateAppointmentStatus
} = require('../controllers/appointmentController');
const authenticateToken = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/', authenticateToken, createAppointment);
router.get('/my', authenticateToken, getMyAppointments);
router.get('/', authenticateToken, getAppointments);
router.put('/:id/status', authenticateToken, updateAppointmentStatus);

module.exports = router;
