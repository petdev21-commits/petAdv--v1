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
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true

    // Get initial session on mount
    const initializeAuth = async () => {
      try {
        // Get current session from Supabase
        const { data: { session }, error: sessionError } = await supabase.auth.getSession()
        
        if (sessionError) {
          console.error('Session error:', sessionError)
          if (mounted) {
            setUser(null)
            setLoading(false)
          }
          return
        }

        if (session?.user) {
          // Fetch user data from our custom users table
          const { data: userData, error: userError } = await supabase
            .from('users')
            .select('id, email, role')
            .eq('id', session.user.id)
            .maybeSingle()

          if (mounted) {
            if (userData && !userError) {
              setUser(userData)
            } else {
              console.error('User data error:', userError)
              setUser(null)
            }
            setLoading(false)
          }
        } else {
          if (mounted) {
            setUser(null)
            setLoading(false)
          }
        }
      } catch (error) {
        console.error('Error initializing auth:', error)
        if (mounted) {
          setUser(null)
          setLoading(false)
        }
      }
    }

    // Add a timeout to prevent infinite loading
    const timeout = setTimeout(() => {
      if (mounted && loading) {
        console.warn('Auth initialization timeout - setting loading to false')
        setLoading(false)
      }
    }, 5000) // 5 second timeout

    initializeAuth()

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!mounted) return
        
        console.log('Auth state changed:', event)
        
        if (event === 'SIGNED_OUT') {
          setUser(null)
          setLoading(false)
          return
        }
        
        if (session?.user) {
          try {
            // Fetch user data from our custom users table
            const { data: userData, error } = await supabase
              .from('users')
              .select('id, email, role')
              .eq('id', session.user.id)
              .maybeSingle()

            if (mounted) {
              if (userData && !error) {
                setUser(userData)
              } else {
                console.error('Error fetching user data:', error)
                setUser(null)
              }
              setLoading(false)
            }
          } catch (error) {
            console.error('Error in auth state change:', error)
            if (mounted) {
              setUser(null)
              setLoading(false)
            }
          }
        } else {
          if (mounted) {
            setUser(null)
            setLoading(false)
          }
        }
      }
    )

    return () => {
      mounted = false
      clearTimeout(timeout)
      subscription.unsubscribe()
    }
  }, [])

  const signUp = async (email: string, password: string, role: string) => {
    try {
      setLoading(true)
      const { user: newUser, error } = await authService.signUp(email, password, role)
      if (error) {
        setLoading(false)
        return { success: false, error }
      }
      setUser(newUser)
      setLoading(false)
      return { success: true }
    } catch (error) {
      setLoading(false)
      return { success: false, error: error instanceof Error ? error.message : 'An error occurred' }
    }
  }

  const signIn = async (email: string, password: string) => {
    try {
      setLoading(true)
      const { user: signedInUser, error } = await authService.signIn(email, password)
      if (error) {
        setLoading(false)
        return { success: false, error }
      }
      setUser(signedInUser)
      setLoading(false)
      return { success: true }
    } catch (error) {
      setLoading(false)
      return { success: false, error: error instanceof Error ? error.message : 'An error occurred' }
    }
  }

  const signOut = async () => {
    try {
      setLoading(true)
      await authService.signOut()
      setUser(null)
      setLoading(false)
      
      // Force redirect to sign in page
      window.location.href = '/signin'
    } catch (error) {
      console.error('Error signing out:', error)
      // Force sign out even if there's an error
      setUser(null)
      setLoading(false)
      window.location.href = '/signin'
    }
  }

  const refreshUser = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      
      if (session?.user) {
        const { data: userData, error } = await supabase
          .from('users')
          .select('id, email, role')
          .eq('id', session.user.id)
          .maybeSingle()
        
        if (userData && !error) {
          setUser(userData)
        }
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
