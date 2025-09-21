const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { verifyProjectAccess } = require('../middleware/auth');

const router = express.Router();

// Get chat messages for a project
router.get('/project/:projectId', verifyProjectAccess, async (req, res) => {
  try {
    const { projectId } = req.params;
    const { limit = 50, offset = 0 } = req.query;

    const result = await pool.query(
      `SELECT cm.*, u.first_name, u.last_name, u.avatar_url
       FROM chat_messages cm
       JOIN users u ON cm.user_id = u.id
       WHERE cm.project_id = $1
       ORDER BY cm.created_at DESC
       LIMIT $2 OFFSET $3`,
      [projectId, parseInt(limit), parseInt(offset)]
    );

    res.json({ messages: result.rows.reverse() });
  } catch (error) {
    console.error('Get chat messages error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Send chat message
router.post('/project/:projectId', verifyProjectAccess, [
  body('content').trim().isLength({ min: 1, max: 1000 }),
  body('messageType').optional().isIn(['text', 'system'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { projectId } = req.params;
    const { content, messageType = 'text' } = req.body;
    const userId = req.user.id;

    const result = await pool.query(
      'INSERT INTO chat_messages (project_id, user_id, content, message_type) VALUES ($1, $2, $3, $4) RETURNING *',
      [projectId, userId, content, messageType]
    );

    const message = result.rows[0];

    // Get user info for the response
    const userResult = await pool.query(
      'SELECT first_name, last_name, avatar_url FROM users WHERE id = $1',
      [userId]
    );

    const user = userResult.rows[0];

    res.status(201).json({
      message: 'Message sent successfully',
      chatMessage: {
        ...message,
        first_name: user.first_name,
        last_name: user.last_name,
        avatar_url: user.avatar_url
      }
    });
  } catch (error) {
    console.error('Send chat message error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

