const express = require('express');
const {
  createCampaign,
  getCampaigns,
  getCampaignById,
  updateCampaignStatus,
  registerCampaignParticipant,
  getCampaignParticipants,
  getMyCampaignRegistrations
} = require('../controllers/campaignController');
const authenticateToken = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/', authenticateToken, createCampaign);
router.get('/', authenticateToken, getCampaigns);
router.get('/my-registrations', authenticateToken, getMyCampaignRegistrations);
router.get('/:id', authenticateToken, getCampaignById);
router.put('/:id/status', authenticateToken, updateCampaignStatus);
router.post('/:id/participants', authenticateToken, registerCampaignParticipant);
router.get('/:id/participants', authenticateToken, getCampaignParticipants);

module.exports = router;
