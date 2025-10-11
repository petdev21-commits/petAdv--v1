'use client'

import React, { createContext, useContext, useEffect, useState } from 'react'
import { authService, type AuthUser } from '@/lib/auth'
import { supabase } from '@/lib/supabase'
import { sessionPersistence } from '@/lib/sessionPersistence'

interface AuthContextType {
  user: AuthUser | null
  loading: boolean
  signUp: (email: string, password: string, role: string) => Promise<{ success: boolean; error?: string }>
  signIn: (email: string, password: string) => Promise<{ success: boolean; error?: string }>
  signOut: () => Promise<void>
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true

    // Get initial session on mount
    const getInitialSession = async () => {
      try {
        // Check if we have a valid session
        const hasSession = await sessionPersistence.hasValidSession()
        if (hasSession && mounted) {
          // Get user data from session
          const userData = await sessionPersistence.getCurrentUserFromSession()
          if (userData && mounted) {
            setUser(userData)
          }
        }
        if (mounted) setLoading(false)
      } catch (error) {
        console.error('Error getting initial session:', error)
        if (mounted) setLoading(false)
      }
    }

    getInitialSession()

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!mounted) return
        
        if (session?.user) {
          // Fetch user data from our custom users table
          const { data: userData, error } = await supabase
            .from('users')
            .select('id, email, role')
            .eq('id', session.user.id)
            .single()

          if (userData && mounted) {
            setUser(userData)
          }
          if (mounted) setLoading(false)
        } else {
          if (mounted) setUser(null)
          if (mounted) setLoading(false)
        }
      }
    )

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  const signUp = async (email: string, password: string, role: string) => {
    try {
      const { user: newUser, error } = await authService.signUp(email, password, role)
      if (error) {
        return { success: false, error }
      }
      setUser(newUser)
      return { success: true }
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'An error occurred' }
    }
  }

  const signIn = async (email: string, password: string) => {
    try {
      const { user: signedInUser, error } = await authService.signIn(email, password)
      if (error) {
        return { success: false, error }
      }
      // Don't call getCurrentUser() again - we already have the user data
      setUser(signedInUser)
      return { success: true }
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'An error occurred' }
    }
  }

  const signOut = async () => {
    try {
      // Clear session persistence first
      await sessionPersistence.clearSession()
      
      // Then sign out from Supabase
      await authService.signOut()
      
      // Clear local state
      setUser(null)
      
      // Force redirect to sign in page
      window.location.href = '/signin'
    } catch (error) {
      console.error('Error signing out:', error)
      // Force sign out even if there's an error
      setUser(null)
      window.location.href = '/signin'
    }
  }

  const refreshUser = async () => {
    try {
      // First try to refresh the session
      const sessionRefreshed = await sessionPersistence.refreshSession()
      if (sessionRefreshed) {
        // Get user data from refreshed session
        const userData = await sessionPersistence.getCurrentUserFromSession()
        if (userData) {
          setUser(userData)
        }
      } else {
        // If session refresh failed, try to get current user
        const { user: currentUser } = await authService.getCurrentUser()
        setUser(currentUser)
      }
    } catch (error) {
      console.error('Error refreshing user:', error)
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, signUp, signIn, signOut, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
