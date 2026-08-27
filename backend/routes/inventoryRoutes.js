const express = require('express');
const {
  getInventory,
  getInventoryByBloodGroup,
  createInventoryTransaction
} = require('../controllers/inventoryController');
const authenticateToken = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', authenticateToken, getInventory);
router.post('/transactions', authenticateToken, createInventoryTransaction);
router.get('/:blood_group', authenticateToken, getInventoryByBloodGroup);

module.exports = router;
