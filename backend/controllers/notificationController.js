const pool = require('../config/db');

// 1. Get all notifications for the authenticated user (GET /api/notifications)
const getNotifications = async (req, res) => {
  try {
    const userId = req.user.user_id;

    const [rows] = await pool.query(
      `SELECT 
        notification_id,
        user_id,
        message,
        is_read,
        created_at
       FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [userId]
    );

    return res.status(200).json({
      status: 'success',
      data: rows
    });
  } catch (error) {
    console.error('Fetch notifications error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve notifications'
    });
  }
};

// 2. Get unread notifications for the authenticated user (GET /api/notifications/unread)
const getUnreadNotifications = async (req, res) => {
  try {
    const userId = req.user.user_id;

    const [rows] = await pool.query(
      `SELECT 
        notification_id,
        user_id,
        message,
        is_read,
        created_at
       FROM notifications
       WHERE user_id = ? AND is_read = FALSE
       ORDER BY created_at DESC`,
      [userId]
    );

    return res.status(200).json({
      status: 'success',
      data: rows
    });
  } catch (error) {
    console.error('Fetch unread notifications error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to retrieve unread notifications'
    });
  }
};

// 3. Mark single notification as read (PUT /api/notifications/:id/read)
const markAsRead = async (req, res) => {
  try {
    const notificationId = parseInt(req.params.id, 10);
    const userId = req.user.user_id;

    if (isNaN(notificationId)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid notification_id parameter'
      });
    }

    // Verify notification exists and check ownership
    const [rows] = await pool.query(
      'SELECT notification_id, user_id FROM notifications WHERE notification_id = ?',
      [notificationId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Notification not found'
      });
    }

    const notification = rows[0];

    // Security Ownership Check: Prevent users from modifying other users' notifications
    if (notification.user_id !== userId) {
      return res.status(403).json({
        status: 'error',
        message: 'Forbidden: You are not authorized to update this notification'
      });
    }

    // Update notification status
    await pool.query(
      'UPDATE notifications SET is_read = TRUE WHERE notification_id = ? AND user_id = ?',
      [notificationId, userId]
    );

    return res.status(200).json({
      status: 'success',
      message: 'Notification marked as read',
      data: {
        notification_id: notificationId,
        is_read: true
      }
    });
  } catch (error) {
    console.error('Mark notification as read error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to update notification'
    });
  }
};

// 4. Mark all notifications as read for the authenticated user (PUT /api/notifications/read-all)
const markAllAsRead = async (req, res) => {
  try {
    const userId = req.user.user_id;

    await pool.query(
      'UPDATE notifications SET is_read = TRUE WHERE user_id = ? AND is_read = FALSE',
      [userId]
    );

    return res.status(200).json({
      status: 'success',
      message: 'All notifications marked as read'
    });
  } catch (error) {
    console.error('Mark all notifications as read error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to update notifications'
    });
  }
};

// 5. Create a notification (POST /api/notifications)
const createNotification = async (req, res) => {
  try {
    // Role Authorization Check: Only ADMIN or HOSPITAL accounts can create notifications
    if (req.user.role !== 'ADMIN' && req.user.role !== 'HOSPITAL') {
      return res.status(403).json({
        status: 'error',
        message: 'Forbidden: Insufficient permissions to create notifications'
      });
    }

    const { target_user_id, user_id, message } = req.body;
    const recipientUserId = target_user_id || user_id;

    // Validate required fields
    if (!recipientUserId || !message) {
      return res.status(400).json({
        status: 'error',
        message: 'Target user_id and message are required'
      });
    }

    const parsedUserId = parseInt(recipientUserId, 10);
    if (isNaN(parsedUserId)) {
      return res.status(400).json({
        status: 'error',
        message: 'user_id must be a valid integer'
      });
    }

    // Verify recipient user exists in users table
    const [users] = await pool.query(
      'SELECT user_id FROM users WHERE user_id = ?',
      [parsedUserId]
    );

    if (users.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Target user not found'
      });
    }

    // Insert new notification
    const [result] = await pool.query(
      'INSERT INTO notifications (user_id, message, is_read) VALUES (?, ?, FALSE)',
      [parsedUserId, message]
    );

    return res.status(201).json({
      status: 'success',
      message: 'Notification created successfully',
      data: {
        notification_id: result.insertId,
        user_id: parsedUserId,
        message,
        is_read: false
      }
    });
  } catch (error) {
    console.error('Create notification error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to create notification'
    });
  }
};

module.exports = {
  getNotifications,
  getUnreadNotifications,
  markAsRead,
  markAllAsRead,
  createNotification
};
