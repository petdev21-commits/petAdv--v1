import { supabase } from './supabase'
import { petCoinWalletService } from './petCoinWallets'

export interface NewUser {
  email: string
  password: string
  role: string
}

export interface UserManagementResult {
  success: boolean
  error?: string
  user?: any
}

export const userManagementService = {
  async createUser(userData: NewUser): Promise<UserManagementResult> {
    try {
      // Simple approach: Just add to users table with a generated ID
      const userId = crypto.randomUUID()
      
      const { data, error } = await supabase
        .from('users')
        .insert({
          id: userId,
          email: userData.email,
          role: userData.role,
          password: userData.password, // Store password directly (for demo purposes)
        })
        .select('id, email, role')
        .single()

      if (error) {
            return { success: false, error: error.message }
          }

          // Create a PET coin wallet for the new user
          const { success: walletCreated, error: walletError } = await petCoinWalletService.createWalletForUser(userId)
          
          if (walletError) {
            console.error('Error creating wallet for new user:', walletError)
            // Don't fail user creation if wallet creation fails, just log the error
          }

          return { success: true, user: data }
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'An error occurred' 
      }
    }
  },

  async getAllUsers(): Promise<{ users: any[]; error: string | null }> {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('id, email, role, created_at')
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Database error:', error)
        return { users: [], error: error.message }
      }

      return { users: data || [], error: null }
    } catch (error) {
      console.error('Service error:', error)
      return { 
        users: [], 
        error: error instanceof Error ? error.message : 'Failed to fetch users' 
      }
    }
  },

  async deleteUser(userId: string): Promise<UserManagementResult> {
    try {
      const { error } = await supabase
        .from('users')
        .delete()
        .eq('id', userId)

      if (error) {
        return { success: false, error: error.message }
      }

      return { success: true }
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Failed to delete user' 
      }
    }
  }
}
