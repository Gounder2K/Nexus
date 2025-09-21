'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import axios from 'axios'
import { ArrowLeft, Users, Settings, MoreVertical } from 'lucide-react'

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

interface ProjectHeaderProps {
  project: Project
  onUpdate: () => void
}

export default function ProjectHeader({ project, onUpdate }: ProjectHeaderProps) {
  const [showMenu, setShowMenu] = useState(false)
  const router = useRouter()
  const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'

  const handleBackToDashboard = () => {
    router.push('/dashboard')
  }

  return (
    <header className="bg-white shadow-sm border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center space-x-4">
            <button
              onClick={handleBackToDashboard}
              className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            
            <div className="flex items-center">
              <div
                className="w-4 h-4 rounded-full mr-3"
                style={{ backgroundColor: project.color }}
              />
              <div>
                <h1 className="text-xl font-semibold text-gray-900">{project.name}</h1>
                <p className="text-sm text-gray-500">
                  Owner: {project.owner_first_name} {project.owner_last_name}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <div className="flex items-center text-sm text-gray-500">
              <Users className="h-4 w-4 mr-1" />
              <span>{project.members.length} member{project.members.length !== 1 ? 's' : ''}</span>
            </div>

            <div className="relative">
              <button
                onClick={() => setShowMenu(!showMenu)}
                className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
              >
                <MoreVertical className="h-5 w-5" />
              </button>
              
              {showMenu && (
                <div className="absolute right-0 top-10 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-10 min-w-[160px]">
                  <button
                    onClick={() => {
                      setShowMenu(false)
                      // TODO: Implement project settings
                    }}
                    className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center"
                  >
                    <Settings className="h-4 w-4 mr-2" />
                    Project Settings
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {project.description && (
          <div className="pb-4">
            <p className="text-gray-600">{project.description}</p>
          </div>
        )}
      </div>
    </header>
  )
}

