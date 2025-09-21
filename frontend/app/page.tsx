'use client'

import { useAuth } from '@/contexts/AuthContext'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import AuthForm from '@/components/AuthForm'

export default function Home() {
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && user) {
      router.push('/dashboard')
    }
  }, [user, loading, router])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 to-primary-100">
      <div className="container mx-auto px-4 py-16">
        <div className="max-w-md mx-auto">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-gray-900 mb-2">Nexus</h1>
            <p className="text-gray-600">Real-time project management tool</p>
          </div>
          
          <div className="card p-8">
            <AuthForm />
          </div>
          
          <div className="mt-8 text-center">
            <p className="text-gray-600 text-sm">
              Collaborate in real-time with your team using Kanban boards and instant messaging
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

