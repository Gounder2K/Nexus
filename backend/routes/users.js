const express = require('express');
const pool = require('../config/database');

const router = express.Router();

// Get all users (for adding to projects)
router.get('/search', async (req, res) => {
  try {
    const { q } = req.query;
    
    if (!q || q.length < 2) {
      return res.status(400).json({ error: 'Search query must be at least 2 characters' });
    }

    const result = await pool.query(
      `SELECT id, first_name, last_name, email, avatar_url
       FROM users 
       WHERE (first_name ILIKE $1 OR last_name ILIKE $1 OR email ILIKE $1)
       AND id != $2
       ORDER BY first_name, last_name
       LIMIT 10`,
      [`%${q}%`, req.user.id]
    );

    res.json({ users: result.rows });
  } catch (error) {
    console.error('Search users error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user profile
router.get('/:userId', async (req, res) => {
  try {
    const { userId } = req.params;

    const result = await pool.query(
      `SELECT id, first_name, last_name, email, avatar_url, role, created_at
       FROM users 
       WHERE id = $1`,
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = result.rows[0];

    // Get user's projects count
    const projectsResult = await pool.query(
      `SELECT COUNT(*) as project_count
       FROM projects p
       LEFT JOIN project_members pm ON p.id = pm.project_id
       WHERE p.owner_id = $1 OR pm.user_id = $1`,
      [userId]
    );

    // Get user's tasks count
    const tasksResult = await pool.query(
      `SELECT COUNT(*) as task_count
       FROM tasks t
       JOIN projects p ON t.project_id = p.id
       LEFT JOIN project_members pm ON p.id = pm.project_id
       WHERE p.owner_id = $1 OR pm.user_id = $1`,
      [userId]
    );

    res.json({
      user: {
        ...user,
        projectCount: parseInt(projectsResult.rows[0].project_count),
        taskCount: parseInt(tasksResult.rows[0].task_count)
      }
    });
  } catch (error) {
    console.error('Get user profile error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

