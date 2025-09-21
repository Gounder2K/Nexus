const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { verifyProjectAccess } = require('../middleware/auth');

const router = express.Router();

// Get all tasks for a project
router.get('/project/:projectId', verifyProjectAccess, async (req, res) => {
  try {
    const { projectId } = req.params;

    const result = await pool.query(
      `SELECT t.*, 
              u1.first_name as assignee_first_name, u1.last_name as assignee_last_name, u1.avatar_url as assignee_avatar,
              u2.first_name as creator_first_name, u2.last_name as creator_last_name,
              tc.name as column_name, tc.position as column_position, tc.color as column_color
       FROM tasks t
       LEFT JOIN users u1 ON t.assignee_id = u1.id
       LEFT JOIN users u2 ON t.creator_id = u2.id
       LEFT JOIN task_columns tc ON t.column_id = tc.id
       WHERE t.project_id = $1
       ORDER BY tc.position ASC, t.position ASC`,
      [projectId]
    );

    res.json({ tasks: result.rows });
  } catch (error) {
    console.error('Get tasks error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single task
router.get('/:taskId', async (req, res) => {
  try {
    const { taskId } = req.params;

    const taskResult = await pool.query(
      `SELECT t.*, 
              u1.first_name as assignee_first_name, u1.last_name as assignee_last_name, u1.avatar_url as assignee_avatar,
              u2.first_name as creator_first_name, u2.last_name as creator_last_name,
              tc.name as column_name, tc.position as column_position, tc.color as column_color
       FROM tasks t
       LEFT JOIN users u1 ON t.assignee_id = u1.id
       LEFT JOIN users u2 ON t.creator_id = u2.id
       LEFT JOIN task_columns tc ON t.column_id = tc.id
       WHERE t.id = $1`,
      [taskId]
    );

    if (taskResult.rows.length === 0) {
      return res.status(404).json({ error: 'Task not found' });
    }

    const task = taskResult.rows[0];

    // Get comments
    const commentsResult = await pool.query(
      `SELECT c.*, u.first_name, u.last_name, u.avatar_url
       FROM comments c
       JOIN users u ON c.user_id = u.id
       WHERE c.task_id = $1
       ORDER BY c.created_at ASC`,
      [taskId]
    );

    res.json({
      task: {
        ...task,
        comments: commentsResult.rows
      }
    });
  } catch (error) {
    console.error('Get task error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create task
router.post('/', [
  body('title').trim().isLength({ min: 1, max: 255 }),
  body('description').optional().trim(),
  body('projectId').isInt(),
  body('columnId').isInt(),
  body('assigneeId').optional().isInt(),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
  body('dueDate').optional().isISO8601()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { title, description, projectId, columnId, assigneeId, priority, dueDate } = req.body;
    const creatorId = req.user.id;

    // Verify project access
    const projectAccess = await pool.query(
      `SELECT pm.role FROM project_members pm 
       WHERE pm.project_id = $1 AND pm.user_id = $2
       UNION
       SELECT 'owner' as role FROM projects 
       WHERE id = $1 AND owner_id = $2`,
      [projectId, creatorId]
    );

    if (projectAccess.rows.length === 0) {
      return res.status(403).json({ error: 'Access denied to this project' });
    }

    // Get next position in column
    const positionResult = await pool.query(
      'SELECT COALESCE(MAX(position), 0) + 1 as next_position FROM tasks WHERE column_id = $1',
      [columnId]
    );

    const nextPosition = positionResult.rows[0].next_position;

    const result = await pool.query(
      'INSERT INTO tasks (title, description, project_id, column_id, assignee_id, creator_id, priority, due_date, position) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *',
      [title, description, projectId, columnId, assigneeId, creatorId, priority || 'medium', dueDate, nextPosition]
    );

    const task = result.rows[0];

    // Log activity
    await pool.query(
      'INSERT INTO activity_logs (project_id, user_id, action, entity_type, entity_id, details) VALUES ($1, $2, $3, $4, $5, $6)',
      [projectId, creatorId, 'created', 'task', task.id, JSON.stringify({ title })]
    );

    res.status(201).json({
      message: 'Task created successfully',
      task
    });
  } catch (error) {
    console.error('Create task error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update task
router.put('/:taskId', [
  body('title').optional().trim().isLength({ min: 1, max: 255 }),
  body('description').optional().trim(),
  body('columnId').optional().isInt(),
  body('assigneeId').optional().isInt(),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']),
  body('status').optional().isIn(['todo', 'in_progress', 'review', 'done']),
  body('dueDate').optional().isISO8601()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { taskId } = req.params;
    const { title, description, columnId, assigneeId, priority, status, dueDate } = req.body;

    // Get current task to verify access
    const currentTask = await pool.query(
      'SELECT project_id, column_id FROM tasks WHERE id = $1',
      [taskId]
    );

    if (currentTask.rows.length === 0) {
      return res.status(404).json({ error: 'Task not found' });
    }

    const projectId = currentTask.rows[0].project_id;

    // Verify project access
    const projectAccess = await pool.query(
      `SELECT pm.role FROM project_members pm 
       WHERE pm.project_id = $1 AND pm.user_id = $2
       UNION
       SELECT 'owner' as role FROM projects 
       WHERE id = $1 AND owner_id = $2`,
      [projectId, req.user.id]
    );

    if (projectAccess.rows.length === 0) {
      return res.status(403).json({ error: 'Access denied to this project' });
    }

    const updateFields = [];
    const values = [];
    let paramCount = 1;

    if (title !== undefined) {
      updateFields.push(`title = $${paramCount}`);
      values.push(title);
      paramCount++;
    }

    if (description !== undefined) {
      updateFields.push(`description = $${paramCount}`);
      values.push(description);
      paramCount++;
    }

    if (columnId !== undefined) {
      updateFields.push(`column_id = $${paramCount}`);
      values.push(columnId);
      paramCount++;
    }

    if (assigneeId !== undefined) {
      updateFields.push(`assignee_id = $${paramCount}`);
      values.push(assigneeId);
      paramCount++;
    }

    if (priority !== undefined) {
      updateFields.push(`priority = $${paramCount}`);
      values.push(priority);
      paramCount++;
    }

    if (status !== undefined) {
      updateFields.push(`status = $${paramCount}`);
      values.push(status);
      paramCount++;
    }

    if (dueDate !== undefined) {
      updateFields.push(`due_date = $${paramCount}`);
      values.push(dueDate);
      paramCount++;
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(taskId);

    const result = await pool.query(
      `UPDATE tasks SET ${updateFields.join(', ')} WHERE id = $${paramCount} RETURNING *`,
      values
    );

    // Log activity
    await pool.query(
      'INSERT INTO activity_logs (project_id, user_id, action, entity_type, entity_id, details) VALUES ($1, $2, $3, $4, $5, $6)',
      [projectId, req.user.id, 'updated', 'task', taskId, JSON.stringify({ fields: Object.keys(req.body) })]
    );

    res.json({
      message: 'Task updated successfully',
      task: result.rows[0]
    });
  } catch (error) {
    console.error('Update task error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete task
router.delete('/:taskId', async (req, res) => {
  try {
    const { taskId } = req.params;

    // Get task to verify access
    const taskResult = await pool.query(
      'SELECT project_id, creator_id FROM tasks WHERE id = $1',
      [taskId]
    );

    if (taskResult.rows.length === 0) {
      return res.status(404).json({ error: 'Task not found' });
    }

    const { project_id, creator_id } = taskResult.rows[0];

    // Verify access (creator or project admin/owner)
    const projectAccess = await pool.query(
      `SELECT pm.role FROM project_members pm 
       WHERE pm.project_id = $1 AND pm.user_id = $2
       UNION
       SELECT 'owner' as role FROM projects 
       WHERE id = $1 AND owner_id = $2`,
      [project_id, req.user.id]
    );

    if (projectAccess.rows.length === 0) {
      return res.status(403).json({ error: 'Access denied to this project' });
    }

    const userRole = projectAccess.rows[0].role;
    const isCreator = creator_id === req.user.id;
    const isAdmin = userRole === 'admin' || userRole === 'owner';

    if (!isCreator && !isAdmin) {
      return res.status(403).json({ error: 'Only task creator or project admin can delete tasks' });
    }

    await pool.query('DELETE FROM tasks WHERE id = $1', [taskId]);

    // Log activity
    await pool.query(
      'INSERT INTO activity_logs (project_id, user_id, action, entity_type, entity_id) VALUES ($1, $2, $3, $4, $5)',
      [project_id, req.user.id, 'deleted', 'task', taskId]
    );

    res.json({ message: 'Task deleted successfully' });
  } catch (error) {
    console.error('Delete task error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Add comment to task
router.post('/:taskId/comments', [
  body('content').trim().isLength({ min: 1 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { taskId } = req.params;
    const { content } = req.body;
    const userId = req.user.id;

    // Get task to verify access
    const taskResult = await pool.query(
      'SELECT project_id FROM tasks WHERE id = $1',
      [taskId]
    );

    if (taskResult.rows.length === 0) {
      return res.status(404).json({ error: 'Task not found' });
    }

    const projectId = taskResult.rows[0].project_id;

    // Verify project access
    const projectAccess = await pool.query(
      `SELECT pm.role FROM project_members pm 
       WHERE pm.project_id = $1 AND pm.user_id = $2
       UNION
       SELECT 'owner' as role FROM projects 
       WHERE id = $1 AND owner_id = $2`,
      [projectId, userId]
    );

    if (projectAccess.rows.length === 0) {
      return res.status(403).json({ error: 'Access denied to this project' });
    }

    const result = await pool.query(
      'INSERT INTO comments (content, task_id, user_id) VALUES ($1, $2, $3) RETURNING *',
      [content, taskId, userId]
    );

    const comment = result.rows[0];

    // Log activity
    await pool.query(
      'INSERT INTO activity_logs (project_id, user_id, action, entity_type, entity_id, details) VALUES ($1, $2, $3, $4, $5, $6)',
      [projectId, userId, 'commented', 'task', taskId, JSON.stringify({ commentId: comment.id })]
    );

    res.status(201).json({
      message: 'Comment added successfully',
      comment
    });
  } catch (error) {
    console.error('Add comment error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update task positions (for drag and drop)
router.put('/:taskId/position', [
  body('columnId').isInt(),
  body('position').isInt()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { taskId } = req.params;
    const { columnId, position } = req.body;

    // Get task to verify access
    const taskResult = await pool.query(
      'SELECT project_id FROM tasks WHERE id = $1',
      [taskId]
    );

    if (taskResult.rows.length === 0) {
      return res.status(404).json({ error: 'Task not found' });
    }

    const projectId = taskResult.rows[0].project_id;

    // Verify project access
    const projectAccess = await pool.query(
      `SELECT pm.role FROM project_members pm 
       WHERE pm.project_id = $1 AND pm.user_id = $2
       UNION
       SELECT 'owner' as role FROM projects 
       WHERE id = $1 AND owner_id = $2`,
      [projectId, req.user.id]
    );

    if (projectAccess.rows.length === 0) {
      return res.status(403).json({ error: 'Access denied to this project' });
    }

    // Update task position
    await pool.query(
      'UPDATE tasks SET column_id = $1, position = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3',
      [columnId, position, taskId]
    );

    res.json({ message: 'Task position updated successfully' });
  } catch (error) {
    console.error('Update task position error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;

