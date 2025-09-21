'use client'

import React, { createContext, useContext, useEffect, useState } from 'react'
import { io, Socket } from 'socket.io-client'
import { useAuth } from './AuthContext'

interface SocketContextType {
  socket: Socket | null
  isConnected: boolean
  joinProject: (projectId: number) => void
  leaveProject: (projectId: number) => void
  sendMessage: (projectId: number, content: string) => void
  onMessage: (callback: (message: any) => void) => void
  onTaskUpdate: (callback: (data: any) => void) => void
  onTaskCreate: (callback: (data: any) => void) => void
  onTaskDelete: (callback: (data: any) => void) => void
  onUserJoin: (callback: (data: any) => void) => void
  onUserLeave: (callback: (data: any) => void) => void
  onTyping: (callback: (data: any) => void) => void
  onStopTyping: (callback: (data: any) => void) => void
  emitTyping: (projectId: number) => void
  emitStopTyping: (projectId: number) => void
}

const SocketContext = createContext<SocketContextType | undefined>(undefined)

const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const { token } = useAuth()

  useEffect(() => {
    if (token) {
      const newSocket = io(SOCKET_URL, {
        auth: {
          token
        }
      })

      newSocket.on('connect', () => {
        console.log('Connected to server')
        setIsConnected(true)
      })

      newSocket.on('disconnect', () => {
        console.log('Disconnected from server')
        setIsConnected(false)
      })

      newSocket.on('error', (error) => {
        console.error('Socket error:', error)
      })

      setSocket(newSocket)

      return () => {
        newSocket.close()
      }
    }
  }, [token])

  const joinProject = (projectId: number) => {
    if (socket) {
      socket.emit('join_project', projectId)
    }
  }

  const leaveProject = (projectId: number) => {
    if (socket) {
      socket.emit('leave_project', projectId)
    }
  }

  const sendMessage = (projectId: number, content: string) => {
    if (socket) {
      socket.emit('send_message', {
        projectId,
        content,
        messageType: 'text'
      })
    }
  }

  const onMessage = (callback: (message: any) => void) => {
    if (socket) {
      socket.on('new_message', callback)
    }
  }

  const onTaskUpdate = (callback: (data: any) => void) => {
    if (socket) {
      socket.on('task_updated', callback)
    }
  }

  const onTaskCreate = (callback: (data: any) => void) => {
    if (socket) {
      socket.on('task_created', callback)
    }
  }

  const onTaskDelete = (callback: (data: any) => void) => {
    if (socket) {
      socket.on('task_deleted', callback)
    }
  }

  const onUserJoin = (callback: (data: any) => void) => {
    if (socket) {
      socket.on('user_joined', callback)
    }
  }

  const onUserLeave = (callback: (data: any) => void) => {
    if (socket) {
      socket.on('user_left', callback)
    }
  }

  const onTyping = (callback: (data: any) => void) => {
    if (socket) {
      socket.on('user_typing', callback)
    }
  }

  const onStopTyping = (callback: (data: any) => void) => {
    if (socket) {
      socket.on('user_stopped_typing', callback)
    }
  }

  const emitTyping = (projectId: number) => {
    if (socket) {
      socket.emit('typing_start', { projectId })
    }
  }

  const emitStopTyping = (projectId: number) => {
    if (socket) {
      socket.emit('typing_stop', { projectId })
    }
  }

  const value = {
    socket,
    isConnected,
    joinProject,
    leaveProject,
    sendMessage,
    onMessage,
    onTaskUpdate,
    onTaskCreate,
    onTaskDelete,
    onUserJoin,
    onUserLeave,
    onTyping,
    onStopTyping,
    emitTyping,
    emitStopTyping
  }

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  )
}

export function useSocket() {
  const context = useContext(SocketContext)
  if (context === undefined) {
    throw new Error('useSocket must be used within a SocketProvider')
  }
  return context
}

