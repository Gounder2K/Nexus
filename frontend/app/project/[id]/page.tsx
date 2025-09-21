'use client'

import { useAuth } from '@/contexts/AuthContext'
import { useSocket } from '@/contexts/SocketContext'
import { useEffect, useState } from 'react'
import { useRouter, useParams } from 'next/navigation'
import axios from 'axios'
import KanbanBoard from '@/components/KanbanBoard'
import ChatPanel from '@/components/ChatPanel'
import ProjectHeader from '@/components/ProjectHeader'
import { DragDropContext, DropResult } from 'react-beautiful-dnd'

interface Project {
  id: number
  name: string
  description: string
  color: string
  status: string
  owner_first_name: string
  owner_last_name: string
  members: Array<{
    id: number
    first_name: string
    last_name: string
    email: string
    avatar_url: string
    role: string
  }>
  columns: Array<{
    id: number
    name: string
    position: number
    color: string
  }>
}

interface Task {
  id: number
  title: string
  description: string
  project_id: number
  column_id: number
  assignee_id: number
  creator_id: number
  priority: string
  status: string
  due_date: string
  position: number
  assignee_first_name: string
  assignee_last_name: string
  assignee_avatar: string
  creator_first_name: string
  creator_last_name: string
  column_name: string
  column_position: number
  column_color: string
  created_at: string
  updated_at: string
}

export default function ProjectPage() {
  const { user, loading } = useAuth()
  const { joinProject, leaveProject, onTaskUpdate, onTaskCreate, onTaskDelete } = useSocket()
  const router = useRouter()
  const params = useParams()
  const projectId = parseInt(params.id as string)

  const [project, setProject] = useState<Project | null>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [loadingProject, setLoadingProject] = useState(true)
  const [error, setError] = useState('')

  const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'

  useEffect(() => {
    if (!loading && !user) {
      router.push('/')
    }
  }, [user, loading, router])

  useEffect(() => {
    if (user && projectId) {
      fetchProject()
      fetchTasks()
      joinProject(projectId)
    }

    return () => {
      if (projectId) {
        leaveProject(projectId)
      }
    }
  }, [user, projectId])

  useEffect(() => {
    // Set up real-time listeners
    const handleTaskUpdate = (data: any) => {
      setTasks(prev => prev.map(task => 
        task.id === data.taskId ? { ...task, ...data.updates } : task
      ))
    }

    const handleTaskCreate = (data: any) => {
      setTasks(prev => [...prev, data.task])
    }

    const handleTaskDelete = (data: any) => {
      setTasks(prev => prev.filter(task => task.id !== data.taskId))
    }

    onTaskUpdate(handleTaskUpdate)
    onTaskCreate(handleTaskCreate)
    onTaskDelete(handleTaskDelete)

    return () => {
      // Cleanup listeners if needed
    }
  }, [onTaskUpdate, onTaskCreate, onTaskDelete])

  const fetchProject = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/projects/${projectId}`)
      setProject(response.data.project)
    } catch (error: any) {
      if (error.response?.status === 403) {
        setError('Access denied to this project')
      } else {
        setError('Failed to load project')
      }
    }
  }

  const fetchTasks = async () => {
    try {
      const response = await axios.get(`${API_URL}/api/tasks/project/${projectId}`)
      setTasks(response.data.tasks)
    } catch (error) {
      console.error('Error fetching tasks:', error)
    } finally {
      setLoadingProject(false)
    }
  }

  const handleDragEnd = async (result: DropResult) => {
    const { destination, source, draggableId } = result

    if (!destination) return

    if (
      destination.droppableId === source.droppableId &&
      destination.index === source.index
    ) {
      return
    }

    const taskId = parseInt(draggableId)
    const newColumnId = parseInt(destination.droppableId)
    const newPosition = destination.index

    // Optimistic update
    setTasks(prev => {
      const newTasks = [...prev]
      const taskIndex = newTasks.findIndex(task => task.id === taskId)
      
      if (taskIndex !== -1) {
        newTasks[taskIndex] = {
          ...newTasks[taskIndex],
          column_id: newColumnId,
          position: newPosition
        }
      }
      
      return newTasks
    })

    try {
      await axios.put(`${API_URL}/api/tasks/${taskId}/position`, {
        columnId: newColumnId,
        position: newPosition
      })
    } catch (error) {
      console.error('Error updating task position:', error)
      // Revert optimistic update
      fetchTasks()
    }
  }

  if (loading || loadingProject) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Error</h2>
          <p className="text-gray-600 mb-4">{error}</p>
          <button
            onClick={() => router.push('/dashboard')}
            className="btn-primary"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    )
  }

  if (!project) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Project Not Found</h2>
          <button
            onClick={() => router.push('/dashboard')}
            className="btn-primary"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <ProjectHeader project={project} onUpdate={fetchProject} />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="lg:col-span-3">
            <DragDropContext onDragEnd={handleDragEnd}>
              <KanbanBoard
                project={project}
                tasks={tasks}
                onTaskUpdate={fetchTasks}
              />
            </DragDropContext>
          </div>
          <div className="lg:col-span-1">
            <ChatPanel projectId={projectId} />
          </div>
        </div>
      </div>
    </div>
  )
}

