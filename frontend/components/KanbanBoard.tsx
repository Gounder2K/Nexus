'use client'

import { useState } from 'react'
import { Droppable, Draggable } from 'react-beautiful-dnd'
import axios from 'axios'
import TaskCard from './TaskCard'
import CreateTaskModal from './CreateTaskModal'
import { Plus } from 'lucide-react'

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

interface KanbanBoardProps {
  project: Project
  tasks: Task[]
  onTaskUpdate: () => void
}

export default function KanbanBoard({ project, tasks, onTaskUpdate }: KanbanBoardProps) {
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [selectedColumn, setSelectedColumn] = useState<number | null>(null)

  const handleCreateTask = (columnId: number) => {
    setSelectedColumn(columnId)
    setShowCreateModal(true)
  }

  const handleTaskCreated = () => {
    setShowCreateModal(false)
    setSelectedColumn(null)
    onTaskUpdate()
  }

  // Group tasks by column
  const tasksByColumn = project.columns.reduce((acc, column) => {
    acc[column.id] = tasks
      .filter(task => task.column_id === column.id)
      .sort((a, b) => a.position - b.position)
    return acc
  }, {} as Record<number, Task[]>)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">Kanban Board</h2>
        <div className="text-sm text-gray-600">
          {tasks.length} task{tasks.length !== 1 ? 's' : ''}
        </div>
      </div>

      <div className="flex space-x-6 overflow-x-auto pb-4">
        {project.columns
          .sort((a, b) => a.position - b.position)
          .map((column) => (
            <div key={column.id} className="kanban-column">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center">
                  <div
                    className="w-3 h-3 rounded-full mr-2"
                    style={{ backgroundColor: column.color }}
                  />
                  <h3 className="font-semibold text-gray-900">{column.name}</h3>
                </div>
                <span className="text-sm text-gray-500">
                  {tasksByColumn[column.id]?.length || 0}
                </span>
              </div>

              <Droppable droppableId={column.id.toString()}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`min-h-[400px] transition-colors ${
                      snapshot.isDraggingOver ? 'bg-gray-200' : ''
                    }`}
                  >
                    {tasksByColumn[column.id]?.map((task, index) => (
                      <Draggable
                        key={task.id}
                        draggableId={task.id.toString()}
                        index={index}
                      >
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            {...provided.dragHandleProps}
                            className={`mb-3 ${
                              snapshot.isDragging ? 'rotate-2 scale-105' : ''
                            }`}
                          >
                            <TaskCard
                              task={task}
                              onUpdate={onTaskUpdate}
                            />
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                    
                    <button
                      onClick={() => handleCreateTask(column.id)}
                      className="w-full py-3 border-2 border-dashed border-gray-300 rounded-lg text-gray-500 hover:border-gray-400 hover:text-gray-600 transition-colors flex items-center justify-center"
                    >
                      <Plus className="h-5 w-5 mr-2" />
                      Add Task
                    </button>
                  </div>
                )}
              </Droppable>
            </div>
          ))}
      </div>

      {showCreateModal && selectedColumn && (
        <CreateTaskModal
          project={project}
          columnId={selectedColumn}
          onClose={() => {
            setShowCreateModal(false)
            setSelectedColumn(null)
          }}
          onTaskCreated={handleTaskCreated}
        />
      )}
    </div>
  )
}

