import { supabase, type User } from './supabase'
import { petCoinWalletService } from './petCoinWallets'

export interface AuthUser extends User {
  // Additional auth-specific properties can be added here
}

export const authService = {
  async signUp(email: string, password: string, role: string) {
    try {
      // First, sign up with Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
      })

      if (authError) {
        throw authError
      }

      if (authData.user) {
        // Insert user data into our custom users table
        const { data: userData, error: userError } = await supabase
          .from('users')
          .insert({
            id: authData.user.id,
            email: email,
            role: role,
            // Don't store password in custom table - Supabase Auth handles this
          })
          .select('id, email, role')
          .single()

        if (userError) {
          throw userError
        }

        // Create a PET coin wallet for the new user (non-blocking)
        petCoinWalletService.createWalletForUser(authData.user.id).catch(err => {
          console.error('Wallet creation failed:', err)
        })

        return { user: userData, error: null }
      }

      return { user: null, error: 'Failed to create user' }
    } catch (error) {
      return { user: null, error: error instanceof Error ? error.message : 'An error occurred' }
    }
  },

  async signIn(email: string, password: string) {
    try {
      console.log('Starting sign in for:', email)
      
      // Simple Supabase auth
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (error) {
        console.error('Auth error:', error)
        return { user: null, error: error.message }
      }

      if (data.user) {
        console.log('User authenticated, fetching user data...')
        
        // Simple user data fetch
        const { data: userData, error: userError } = await supabase
          .from('users')
          .select('id, email, role')
          .eq('id', data.user.id)
          .single()

        if (userError) {
          console.error('User data error:', userError)
          return { user: null, error: 'User data not found' }
        }

        if (!userData) {
          return { user: null, error: 'User not found in database' }
        }

        console.log('Sign in successful for:', userData.email)
        return { user: userData, error: null }
      }

      return { user: null, error: 'No user data returned' }
    } catch (error) {
      console.error('Sign in error:', error)
      return { user: null, error: error instanceof Error ? error.message : 'An error occurred' }
    }
  },

  async signOut() {
    try {
      const { error } = await supabase.auth.signOut()
      if (error) {
        throw error
      }
      return { error: null }
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'An error occurred' }
    }
  },

  async getCurrentUser() {
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser()
      
      if (!authUser) {
        return { user: null, error: null }
      }

      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('id, email, role')
        .eq('id', authUser.id)
        .maybeSingle()

      if (userError) {
        console.error('Error fetching current user data:', userError)
        throw userError
      }

      if (!userData) {
        // User doesn't exist in our custom table, return null
        return { user: null, error: null }
      }

      return { user: userData, error: null }
    } catch (error) {
      return { user: null, error: error instanceof Error ? error.message : 'An error occurred' }
    }
  }
}
