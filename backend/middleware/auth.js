const jwt = require('jsonwebtoken');
const pool = require('../config/database');

const authenticateToken = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Verify user still exists
    const userResult = await pool.query(
      'SELECT id, email, first_name, last_name, avatar_url, role FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({ error: 'User not found' });
    }

    req.user = userResult.rows[0];
    next();
  } catch (error) {
    console.error('Token verification error:', error);
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
};

const generateToken = (userId) => {
  return jwt.sign(
    { userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

const verifyProjectAccess = async (req, res, next) => {
  const { projectId } = req.params;
  const userId = req.user.id;

  try {
    const result = await pool.query(
      `SELECT pm.role FROM project_members pm 
       WHERE pm.project_id = $1 AND pm.user_id = $2
       UNION
       SELECT 'owner' as role FROM projects 
       WHERE id = $1 AND owner_id = $2`,
      [projectId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(403).json({ error: 'Access denied to this project' });
    }

    req.projectRole = result.rows[0].role;
    next();
  } catch (error) {
    console.error('Project access verification error:', error);
    return res.status(500).json({ error: 'Error verifying project access' });
  }
};

module.exports = {
  authenticateToken,
  generateToken,
  verifyProjectAccess
};

