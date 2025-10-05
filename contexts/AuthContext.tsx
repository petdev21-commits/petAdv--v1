'use client'

import React, { createContext, useContext, useEffect, useState } from 'react'
import { authService, type AuthUser } from '@/lib/auth'
import { supabase } from '@/lib/supabase'

interface AuthContextType {
  user: AuthUser | null
  loading: boolean
  signUp: (email: string, password: string, role: string) => Promise<{ success: boolean; error?: string }>
  signIn: (email: string, password: string) => Promise<{ success: boolean; error?: string }>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!mounted) return
        
        if (session?.user) {
          // Don't fetch user data again - it's already handled by signIn/signUp
          // Just set loading to false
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
      await authService.signOut()
      setUser(null)
    } catch (error) {
      console.error('Error signing out:', error)
      // Force sign out even if there's an error
      setUser(null)
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, signUp, signIn, signOut }}>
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
