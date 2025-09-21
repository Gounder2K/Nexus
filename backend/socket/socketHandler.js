const jwt = require('jsonwebtoken');
const pool = require('../config/database');

const initializeSocket = (io) => {
  // Authentication middleware for Socket.io
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      
      if (!token) {
        return next(new Error('Authentication error: No token provided'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      
      // Verify user exists
      const userResult = await pool.query(
        'SELECT id, email, first_name, last_name, avatar_url FROM users WHERE id = $1',
        [decoded.userId]
      );

      if (userResult.rows.length === 0) {
        return next(new Error('Authentication error: User not found'));
      }

      socket.userId = decoded.userId;
      socket.user = userResult.rows[0];
      next();
    } catch (error) {
      console.error('Socket authentication error:', error);
      next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`User ${socket.user.first_name} ${socket.user.last_name} connected`);

    // Join project room
    socket.on('join_project', async (projectId) => {
      try {
        // Verify user has access to project
        const projectAccess = await pool.query(
          `SELECT pm.role FROM project_members pm 
           WHERE pm.project_id = $1 AND pm.user_id = $2
           UNION
           SELECT 'owner' as role FROM projects 
           WHERE id = $1 AND owner_id = $2`,
          [projectId, socket.userId]
        );

        if (projectAccess.rows.length === 0) {
          socket.emit('error', { message: 'Access denied to this project' });
          return;
        }

        socket.join(`project_${projectId}`);
        socket.currentProject = projectId;
        
        // Notify others in the project
        socket.to(`project_${projectId}`).emit('user_joined', {
          userId: socket.userId,
          userName: `${socket.user.first_name} ${socket.user.last_name}`,
          timestamp: new Date().toISOString()
        });

        socket.emit('joined_project', { projectId });
      } catch (error) {
        console.error('Join project error:', error);
        socket.emit('error', { message: 'Error joining project' });
      }
    });

    // Leave project room
    socket.on('leave_project', (projectId) => {
      socket.leave(`project_${projectId}`);
      
      // Notify others in the project
      socket.to(`project_${projectId}`).emit('user_left', {
        userId: socket.userId,
        userName: `${socket.user.first_name} ${socket.user.last_name}`,
        timestamp: new Date().toISOString()
      });

      socket.emit('left_project', { projectId });
    });

    // Handle chat messages
    socket.on('send_message', async (data) => {
      try {
        const { projectId, content, messageType = 'text' } = data;

        if (!socket.currentProject || socket.currentProject !== projectId) {
          socket.emit('error', { message: 'Not in this project room' });
          return;
        }

        // Save message to database
        const result = await pool.query(
          'INSERT INTO chat_messages (project_id, user_id, content, message_type) VALUES ($1, $2, $3, $4) RETURNING *',
          [projectId, socket.userId, content, messageType]
        );

        const message = result.rows[0];

        // Broadcast to all users in the project
        io.to(`project_${projectId}`).emit('new_message', {
          id: message.id,
          content: message.content,
          messageType: message.message_type,
          userId: socket.userId,
          userName: `${socket.user.first_name} ${socket.user.last_name}`,
          avatarUrl: socket.user.avatar_url,
          createdAt: message.created_at
        });
      } catch (error) {
        console.error('Send message error:', error);
        socket.emit('error', { message: 'Error sending message' });
      }
    });

    // Handle task updates
    socket.on('task_updated', async (data) => {
      try {
        const { projectId, taskId, updates } = data;

        if (!socket.currentProject || socket.currentProject !== projectId) {
          socket.emit('error', { message: 'Not in this project room' });
          return;
        }

        // Verify user has access to project
        const projectAccess = await pool.query(
          `SELECT pm.role FROM project_members pm 
           WHERE pm.project_id = $1 AND pm.user_id = $2
           UNION
           SELECT 'owner' as role FROM projects 
           WHERE id = $1 AND owner_id = $2`,
          [projectId, socket.userId]
        );

        if (projectAccess.rows.length === 0) {
          socket.emit('error', { message: 'Access denied to this project' });
          return;
        }

        // Broadcast task update to all users in the project
        socket.to(`project_${projectId}`).emit('task_updated', {
          taskId,
          updates,
          updatedBy: {
            userId: socket.userId,
            userName: `${socket.user.first_name} ${socket.user.last_name}`
          },
          timestamp: new Date().toISOString()
        });
      } catch (error) {
        console.error('Task update error:', error);
        socket.emit('error', { message: 'Error updating task' });
      }
    });

    // Handle task creation
    socket.on('task_created', async (data) => {
      try {
        const { projectId, task } = data;

        if (!socket.currentProject || socket.currentProject !== projectId) {
          socket.emit('error', { message: 'Not in this project room' });
          return;
        }

        // Broadcast new task to all users in the project
        socket.to(`project_${projectId}`).emit('task_created', {
          task,
          createdBy: {
            userId: socket.userId,
            userName: `${socket.user.first_name} ${socket.user.last_name}`
          },
          timestamp: new Date().toISOString()
        });
      } catch (error) {
        console.error('Task creation error:', error);
        socket.emit('error', { message: 'Error creating task' });
      }
    });

    // Handle task deletion
    socket.on('task_deleted', async (data) => {
      try {
        const { projectId, taskId } = data;

        if (!socket.currentProject || socket.currentProject !== projectId) {
          socket.emit('error', { message: 'Not in this project room' });
          return;
        }

        // Broadcast task deletion to all users in the project
        socket.to(`project_${projectId}`).emit('task_deleted', {
          taskId,
          deletedBy: {
            userId: socket.userId,
            userName: `${socket.user.first_name} ${socket.user.last_name}`
          },
          timestamp: new Date().toISOString()
        });
      } catch (error) {
        console.error('Task deletion error:', error);
        socket.emit('error', { message: 'Error deleting task' });
      }
    });

    // Handle user typing indicator
    socket.on('typing_start', (data) => {
      const { projectId } = data;
      if (socket.currentProject === projectId) {
        socket.to(`project_${projectId}`).emit('user_typing', {
          userId: socket.userId,
          userName: `${socket.user.first_name} ${socket.user.last_name}`
        });
      }
    });

    socket.on('typing_stop', (data) => {
      const { projectId } = data;
      if (socket.currentProject === projectId) {
        socket.to(`project_${projectId}`).emit('user_stopped_typing', {
          userId: socket.userId
        });
      }
    });

    // Handle disconnection
    socket.on('disconnect', () => {
      console.log(`User ${socket.user.first_name} ${socket.user.last_name} disconnected`);
      
      if (socket.currentProject) {
        // Notify others in the project
        socket.to(`project_${socket.currentProject}`).emit('user_left', {
          userId: socket.userId,
          userName: `${socket.user.first_name} ${socket.user.last_name}`,
          timestamp: new Date().toISOString()
        });
      }
    });
  });
};

module.exports = { initializeSocket };

