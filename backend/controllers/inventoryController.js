const pool = require('../config/db');

const validBloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const validTransactionTypes = ['DONATION', 'REQUEST'];

// 1. Get entire blood inventory (GET /api/inventory)
const getInventory = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT 
        inventory_id, 
        blood_group, 
        units_available, 
        last_updated 
       FROM blood_inventory 
       ORDER BY blood_group ASC`
    );

    return res.status(200).json({
      status: 'success',
      data: rows
    });
  } catch (error) {
    console.error('Fetch inventory error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve blood inventory'
    });
  }
};

// 2. Get inventory for a specific blood group (GET /api/inventory/:blood_group)
const getInventoryByBloodGroup = async (req, res) => {
  try {
    const bloodGroupParam = decodeURIComponent(req.params.blood_group).toUpperCase();

    if (!validBloodGroups.includes(bloodGroupParam)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid blood group parameter'
      });
    }

    const [rows] = await pool.query(
      `SELECT 
        inventory_id, 
        blood_group, 
        units_available, 
        last_updated 
       FROM blood_inventory 
       WHERE blood_group = ?`,
      [bloodGroupParam]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: `Inventory for blood group ${bloodGroupParam} not found`
      });
    }

    return res.status(200).json({
      status: 'success',
      data: rows[0]
    });
  } catch (error) {
    console.error('Fetch inventory by blood group error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve blood group inventory'
    });
  }
};

// 3. Create an inventory transaction and update blood inventory (POST /api/inventory/transactions)
const createInventoryTransaction = async (req, res) => {
  let connection;
  try {
    // Role Authorization Check: Only ADMIN or HOSPITAL roles can manage inventory transactions
    if (req.user.role !== 'ADMIN' && req.user.role !== 'HOSPITAL') {
      return res.status(403).json({
        status: 'error',
        message: 'Forbidden: Insufficient permissions to create inventory transactions'
      });
    }

    const { blood_group, transaction_type, quantity, reference_id } = req.body;

    // Validate blood group
    if (!blood_group || !validBloodGroups.includes(blood_group.toUpperCase())) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid or missing blood_group'
      });
    }

    const formattedBloodGroup = blood_group.toUpperCase();

    // Validate transaction type ('DONATION' or 'REQUEST')
    if (!transaction_type || !validTransactionTypes.includes(transaction_type.toUpperCase())) {
      return res.status(400).json({
        status: 'error',
        message: 'transaction_type must be either DONATION or REQUEST'
      });
    }

    const formattedType = transaction_type.toUpperCase();

    // Validate quantity
    const parsedQuantity = parseInt(quantity, 10);
    if (isNaN(parsedQuantity) || parsedQuantity <= 0) {
      return res.status(400).json({
        status: 'error',
        message: 'quantity must be a positive integer'
      });
    }

    // Obtain dedicated connection for database transaction
    connection = await pool.getConnection();
    await connection.beginTransaction();

    // Lock existing inventory row for update
    const [inventoryRows] = await connection.query(
      'SELECT inventory_id, units_available FROM blood_inventory WHERE blood_group = ? FOR UPDATE',
      [formattedBloodGroup]
    );

    let currentUnits = 0;
    let inventoryId = null;

    if (inventoryRows.length > 0) {
      currentUnits = inventoryRows[0].units_available;
      inventoryId = inventoryRows[0].inventory_id;
    }

    let newUnits = currentUnits;

    if (formattedType === 'DONATION') {
      newUnits = currentUnits + parsedQuantity;
    } else if (formattedType === 'REQUEST') {
      if (currentUnits < parsedQuantity) {
        await connection.rollback();
        connection.release();
        return res.status(409).json({
          status: 'error',
          message: `Insufficient inventory for blood group ${formattedBloodGroup}. Current available units: ${currentUnits}, requested: ${parsedQuantity}`
        });
      }
      newUnits = currentUnits - parsedQuantity;
    }

    // Update or Insert blood_inventory record
    if (inventoryRows.length > 0) {
      await connection.query(
        'UPDATE blood_inventory SET units_available = ? WHERE blood_group = ?',
        [newUnits, formattedBloodGroup]
      );
    } else {
      const [insertInvResult] = await connection.query(
        'INSERT INTO blood_inventory (blood_group, units_available) VALUES (?, ?)',
        [formattedBloodGroup, newUnits]
      );
      inventoryId = insertInvResult.insertId;
    }

    // Insert transaction log into inventory_transactions
    const [txResult] = await connection.query(
      `INSERT INTO inventory_transactions (blood_group, transaction_type, quantity, reference_id)
       VALUES (?, ?, ?, ?)`,
      [formattedBloodGroup, formattedType, parsedQuantity, reference_id || null]
    );

    // Commit database transaction
    await connection.commit();
    connection.release();

    return res.status(201).json({
      status: 'success',
      message: 'Inventory transaction processed successfully',
      data: {
        transaction_id: txResult.insertId,
        blood_group: formattedBloodGroup,
        transaction_type: formattedType,
        quantity: parsedQuantity,
        reference_id: reference_id || null,
        previous_units: currentUnits,
        current_units: newUnits
      }
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
      connection.release();
    }
    console.error('Inventory transaction error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to process inventory transaction'
    });
  }
};

module.exports = {
  getInventory,
  getInventoryByBloodGroup,
  createInventoryTransaction
};
