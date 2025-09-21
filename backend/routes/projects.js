const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { verifyProjectAccess } = require('../middleware/auth');

const router = express.Router();

// Get all projects for user
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id;

    const result = await pool.query(
      `SELECT DISTINCT p.*, u.first_name as owner_first_name, u.last_name as owner_last_name,
              pm.role as user_role
       FROM projects p
       LEFT JOIN users u ON p.owner_id = u.id
       LEFT JOIN project_members pm ON p.id = pm.project_id AND pm.user_id = $1
       WHERE p.owner_id = $1 OR pm.user_id = $1
       ORDER BY p.updated_at DESC`,
      [userId]
    );

    res.json({ projects: result.rows });
  } catch (error) {
    console.error('Get projects error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single project
router.get('/:projectId', verifyProjectAccess, async (req, res) => {
  try {
    const { projectId } = req.params;

    const projectResult = await pool.query(
      `SELECT p.*, u.first_name as owner_first_name, u.last_name as owner_last_name
       FROM projects p
       LEFT JOIN users u ON p.owner_id = u.id
       WHERE p.id = $1`,
      [projectId]
    );

    if (projectResult.rows.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }

    const project = projectResult.rows[0];

    // Get project members
    const membersResult = await pool.query(
      `SELECT u.id, u.first_name, u.last_name, u.email, u.avatar_url, pm.role, pm.joined_at
       FROM project_members pm
       JOIN users u ON pm.user_id = u.id
       WHERE pm.project_id = $1
       ORDER BY pm.joined_at ASC`,
      [projectId]
    );

    // Get task columns
    const columnsResult = await pool.query(
      `SELECT * FROM task_columns 
       WHERE project_id = $1 
       ORDER BY position ASC`,
      [projectId]
    );

    res.json({
      project: {
        ...project,
        members: membersResult.rows,
        columns: columnsResult.rows
      }
    });
  } catch (error) {
    console.error('Get project error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create project
router.post('/', [
  body('name').trim().isLength({ min: 1, max: 255 }),
  body('description').optional().trim(),
  body('color').optional().matches(/^#[0-9A-F]{6}$/i)
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, description, color } = req.body;
    const ownerId = req.user.id;

    const result = await pool.query(
      'INSERT INTO projects (name, description, owner_id, color) VALUES ($1, $2, $3, $4) RETURNING *',
      [name, description, ownerId, color || '#3B82F6']
    );

    const project = result.rows[0];

    // Create default task columns
    const defaultColumns = [
      { name: 'To Do', position: 0, color: '#6B7280' },
      { name: 'In Progress', position: 1, color: '#F59E0B' },
      { name: 'Review', position: 2, color: '#8B5CF6' },
      { name: 'Done', position: 3, color: '#10B981' }
    ];

    for (const column of defaultColumns) {
      await pool.query(
        'INSERT INTO task_columns (project_id, name, position, color) VALUES ($1, $2, $3, $4)',
        [project.id, column.name, column.position, column.color]
      );
    }

    // Log activity
    await pool.query(
      'INSERT INTO activity_logs (project_id, user_id, action, entity_type, entity_id) VALUES ($1, $2, $3, $4, $5)',
      [project.id, ownerId, 'created', 'project', project.id]
    );

    res.status(201).json({
      message: 'Project created successfully',
      project
    });
  } catch (error) {
    console.error('Create project error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update project
router.put('/:projectId', verifyProjectAccess, [
  body('name').optional().trim().isLength({ min: 1, max: 255 }),
  body('description').optional().trim(),
  body('color').optional().matches(/^#[0-9A-F]{6}$/i),
  body('status').optional().isIn(['active', 'archived', 'completed'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { projectId } = req.params;
    const { name, description, color, status } = req.body;

    const updateFields = [];
    const values = [];
    let paramCount = 1;

    if (name !== undefined) {
      updateFields.push(`name = $${paramCount}`);
      values.push(name);
      paramCount++;
    }

    if (description !== undefined) {
      updateFields.push(`description = $${paramCount}`);
      values.push(description);
      paramCount++;
    }

    if (color !== undefined) {
      updateFields.push(`color = $${paramCount}`);
      values.push(color);
      paramCount++;
    }

    if (status !== undefined) {
      updateFields.push(`status = $${paramCount}`);
      values.push(status);
      paramCount++;
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(projectId);

    const result = await pool.query(
      `UPDATE projects SET ${updateFields.join(', ')} WHERE id = $${paramCount} RETURNING *`,
      values
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Log activity
    await pool.query(
      'INSERT INTO activity_logs (project_id, user_id, action, entity_type, entity_id, details) VALUES ($1, $2, $3, $4, $5, $6)',
      [projectId, req.user.id, 'updated', 'project', projectId, JSON.stringify({ fields: Object.keys(req.body) })]
    );

    res.json({
      message: 'Project updated successfully',
      project: result.rows[0]
    });
  } catch (error) {
    console.error('Update project error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete project
router.delete('/:projectId', verifyProjectAccess, async (req, res) => {
  try {
    const { projectId } = req.params;

    // Only owner can delete project
    const projectResult = await pool.query(
      'SELECT owner_id FROM projects WHERE id = $1',
      [projectId]
    );

    if (projectResult.rows.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }

    if (projectResult.rows[0].owner_id !== req.user.id) {
      return res.status(403).json({ error: 'Only project owner can delete the project' });
    }

    await pool.query('DELETE FROM projects WHERE id = $1', [projectId]);

    res.json({ message: 'Project deleted successfully' });
  } catch (error) {
    console.error('Delete project error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Add member to project
router.post('/:projectId/members', verifyProjectAccess, [
  body('email').isEmail().normalizeEmail(),
  body('role').optional().isIn(['member', 'admin'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { projectId } = req.params;
    const { email, role = 'member' } = req.body;

    // Find user by email
    const userResult = await pool.query(
      'SELECT id, first_name, last_name, email FROM users WHERE email = $1',
      [email]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = userResult.rows[0];

    // Check if user is already a member
    const existingMember = await pool.query(
      'SELECT id FROM project_members WHERE project_id = $1 AND user_id = $2',
      [projectId, user.id]
    );

    if (existingMember.rows.length > 0) {
      return res.status(400).json({ error: 'User is already a member of this project' });
    }

    // Add member
    await pool.query(
      'INSERT INTO project_members (project_id, user_id, role) VALUES ($1, $2, $3)',
      [projectId, user.id, role]
    );

    // Log activity
    await pool.query(
      'INSERT INTO activity_logs (project_id, user_id, action, entity_type, entity_id, details) VALUES ($1, $2, $3, $4, $5, $6)',
      [projectId, req.user.id, 'added_member', 'user', user.id, JSON.stringify({ memberEmail: email, role })]
    );

    res.status(201).json({
      message: 'Member added successfully',
      member: {
        id: user.id,
        firstName: user.first_name,
        lastName: user.last_name,
        email: user.email,
        role
      }
    });
  } catch (error) {
    console.error('Add member error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Remove member from project
router.delete('/:projectId/members/:userId', verifyProjectAccess, async (req, res) => {
  try {
    const { projectId, userId } = req.params;

    // Cannot remove project owner
    const projectResult = await pool.query(
      'SELECT owner_id FROM projects WHERE id = $1',
      [projectId]
    );

    if (projectResult.rows[0].owner_id == userId) {
      return res.status(400).json({ error: 'Cannot remove project owner' });
    }

    const result = await pool.query(
      'DELETE FROM project_members WHERE project_id = $1 AND user_id = $2 RETURNING user_id',
      [projectId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Member not found' });
    }

    // Log activity
    await pool.query(
      'INSERT INTO activity_logs (project_id, user_id, action, entity_type, entity_id) VALUES ($1, $2, $3, $4, $5)',
      [projectId, req.user.id, 'removed_member', 'user', userId]
    );

    res.json({ message: 'Member removed successfully' });
  } catch (error) {
    console.error('Remove member error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

