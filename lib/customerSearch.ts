import { supabase } from './supabase'

export interface CustomerSearchResult {
  id: string
  email: string
  role: string
  created_at: string
}

export const customerSearchService = {
  async searchCustomers(query: string, currentUserId: string): Promise<{ customers: CustomerSearchResult[]; error: string | null }> {
    try {
      if (!query.trim()) {
        return { customers: [], error: null }
      }

      // Search for customers only (exclude current user and admins)
      const { data, error } = await supabase
        .from('users')
        .select('id, email, role, created_at')
        .eq('role', 'customer')
        .neq('id', currentUserId) // Exclude current user
        .or(`email.ilike.%${query}%`)
        .order('created_at', { ascending: false })
        .limit(10)

      if (error) {
        throw error
      }

      return { customers: data || [], error: null }
    } catch (error) {
      return { 
        customers: [], 
        error: error instanceof Error ? error.message : 'Failed to search customers' 
      }
    }
  },

  async getAllCustomers(currentUserId: string): Promise<{ customers: CustomerSearchResult[]; error: string | null }> {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('id, email, role, created_at')
        .eq('role', 'customer')
        .neq('id', currentUserId) // Exclude current user
        .order('created_at', { ascending: false })
        .limit(20)

      if (error) {
        throw error
      }

      return { customers: data || [], error: null }
    } catch (error) {
      return { 
        customers: [], 
        error: error instanceof Error ? error.message : 'Failed to fetch customers' 
      }
    }
  }
}
