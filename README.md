# Nexus - Real-Time Project Management Tool

A full-stack application for teams to manage projects, tasks, and communication in a collaborative, real-time environment. The platform includes a Kanban board for task tracking, a real-time chat feature, and user-specific dashboards.

## 🚀 Features

- **Real-time Collaboration**: Bi-directional, real-time communication using Socket.io for instant updates on tasks, live chat, and activity feeds
- **Secure Authentication**: JWT-based user authentication system with secure API endpoints
- **Kanban Board**: Drag-and-drop task management with customizable columns
- **Project Management**: Create and manage projects with team members
- **Real-time Chat**: Instant messaging within project teams
- **Task Comments**: Collaborative discussion on individual tasks
- **User Dashboards**: Personalized project overviews
- **Responsive Design**: Modern UI built with Tailwind CSS

## 🛠️ Technologies

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **PostgreSQL** - Relational database
- **Socket.io** - Real-time communication
- **JWT** - Authentication
- **bcryptjs** - Password hashing

### Frontend
- **Next.js 14** - React framework
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling
- **React Beautiful DnD** - Drag and drop
- **Socket.io Client** - Real-time communication
- **Axios** - HTTP client

### Deployment
- **Vercel** - Frontend hosting
- **Heroku** - Backend hosting
- **GitHub Actions** - CI/CD pipeline

## 📋 Prerequisites

- Node.js 18+ 
- PostgreSQL 13+
- npm or yarn

## 🚀 Getting Started

### 1. Clone the repository

```bash
git clone <repository-url>
cd nexus
```

### 2. Install dependencies

```bash
npm run install-all
```

### 3. Set up the database

Create a PostgreSQL database:

```sql
CREATE DATABASE nexus_db;
```

### 4. Configure environment variables

Copy the example environment file and update it:

```bash
cp backend/env.example backend/.env
```

Update `backend/.env` with your database credentials:

```env
DATABASE_URL=postgresql://username:password@localhost:5432/nexus_db
DB_HOST=localhost
DB_PORT=5432
DB_NAME=nexus_db
DB_USER=username
DB_PASSWORD=password
JWT_SECRET=your-super-secret-jwt-key-here
JWT_EXPIRES_IN=7d
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:3000
```

### 5. Set up the database schema

Run the SQL schema file in your PostgreSQL database:

```bash
psql -U username -d nexus_db -f backend/database/schema.sql
```

### 6. Start the development servers

```bash
npm run dev
```

This will start both the backend server (port 5000) and frontend development server (port 3000).

## 📁 Project Structure

```
nexus/
├── backend/
│   ├── config/
│   │   └── database.js          # Database configuration
│   ├── database/
│   │   └── schema.sql           # Database schema
│   ├── middleware/
│   │   └── auth.js              # Authentication middleware
│   ├── routes/
│   │   ├── auth.js              # Authentication routes
│   │   ├── projects.js          # Project management routes
│   │   ├── tasks.js             # Task management routes
│   │   ├── users.js             # User management routes
│   │   └── chat.js              # Chat routes
│   ├── socket/
│   │   └── socketHandler.js     # Socket.io event handlers
│   ├── server.js                # Main server file
│   └── package.json
├── frontend/
│   ├── app/
│   │   ├── dashboard/           # Dashboard page
│   │   ├── project/[id]/        # Project detail page
│   │   ├── globals.css          # Global styles
│   │   ├── layout.tsx           # Root layout
│   │   └── page.tsx             # Home page
│   ├── components/
│   │   ├── AuthForm.tsx         # Authentication form
│   │   ├── CreateProjectModal.tsx # Project creation modal
│   │   ├── CreateTaskModal.tsx   # Task creation modal
│   │   ├── KanbanBoard.tsx      # Kanban board component
│   │   ├── ProjectCard.tsx      # Project card component
│   │   ├── ProjectHeader.tsx    # Project header component
│   │   ├── TaskCard.tsx         # Task card component
│   │   └── ChatPanel.tsx        # Chat panel component
│   ├── contexts/
│   │   ├── AuthContext.tsx      # Authentication context
│   │   └── SocketContext.tsx    # Socket.io context
│   └── package.json
├── .github/
│   └── workflows/
│       └── deploy.yml            # CI/CD pipeline
└── package.json                 # Root package.json
```

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user
- `PUT /api/auth/profile` - Update user profile

### Projects
- `GET /api/projects` - Get user's projects
- `POST /api/projects` - Create new project
- `GET /api/projects/:id` - Get project details
- `PUT /api/projects/:id` - Update project
- `DELETE /api/projects/:id` - Delete project
- `POST /api/projects/:id/members` - Add project member
- `DELETE /api/projects/:id/members/:userId` - Remove project member

### Tasks
- `GET /api/tasks/project/:projectId` - Get project tasks
- `POST /api/tasks` - Create new task
- `GET /api/tasks/:id` - Get task details
- `PUT /api/tasks/:id` - Update task
- `DELETE /api/tasks/:id` - Delete task
- `POST /api/tasks/:id/comments` - Add task comment
- `PUT /api/tasks/:id/position` - Update task position

### Chat
- `GET /api/chat/project/:projectId` - Get chat messages
- `POST /api/chat/project/:projectId` - Send chat message

## 🔌 Socket.io Events

### Client to Server
- `join_project` - Join project room
- `leave_project` - Leave project room
- `send_message` - Send chat message
- `task_updated` - Task update notification
- `task_created` - Task creation notification
- `task_deleted` - Task deletion notification
- `typing_start` - Start typing indicator
- `typing_stop` - Stop typing indicator

### Server to Client
- `new_message` - New chat message
- `task_updated` - Task update notification
- `task_created` - Task creation notification
- `task_deleted` - Task deletion notification
- `user_joined` - User joined project
- `user_left` - User left project
- `user_typing` - User typing indicator
- `user_stopped_typing` - User stopped typing

## 🚀 Deployment

### Backend (Heroku)

1. Create a Heroku app:
```bash
heroku create nexus-backend-app
```

2. Set environment variables:
```bash
heroku config:set DATABASE_URL=your-postgresql-url
heroku config:set JWT_SECRET=your-jwt-secret
heroku config:set NODE_ENV=production
heroku config:set FRONTEND_URL=https://your-frontend-url.vercel.app
```

3. Deploy:
```bash
git subtree push --prefix backend heroku main
```

### Frontend (Vercel)

1. Connect your GitHub repository to Vercel
2. Set environment variables:
   - `NEXT_PUBLIC_API_URL` - Your backend URL
3. Deploy automatically on push to main branch

### CI/CD Pipeline

The project includes a GitHub Actions workflow that:
- Runs tests on pull requests
- Deploys backend to Heroku on main branch push
- Deploys frontend to Vercel on main branch push

## 🧪 Testing

Run backend tests:
```bash
cd backend
npm test
```

Run frontend linting:
```bash
cd frontend
npm run lint
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 👥 Authors

- **Your Name** - *Initial work* - [YourGitHub](https://github.com/yourusername)

## 🙏 Acknowledgments

- React Beautiful DnD for drag and drop functionality
- Tailwind CSS for styling
- Socket.io for real-time communication
- Next.js team for the amazing framework

