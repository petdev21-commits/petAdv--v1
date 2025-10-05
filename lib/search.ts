import { supabase } from './supabase'

export interface SearchResult {
  id: string
  email: string
  role: string
  created_at: string
}

export const searchService = {
  async searchUsers(query: string): Promise<{ users: SearchResult[]; error: string | null }> {
    try {
      if (!query.trim()) {
        return { users: [], error: null }
      }

      const { data, error } = await supabase
        .from('users')
        .select('id, email, role, created_at')
        .or(`email.ilike.%${query}%,role.ilike.%${query}%`)
        .order('created_at', { ascending: false })
        .limit(20)

      if (error) {
        throw error
      }

      return { users: data || [], error: null }
    } catch (error) {
      return { 
        users: [], 
        error: error instanceof Error ? error.message : 'Failed to search users' 
      }
    }
  },

  async searchByRole(role: string): Promise<{ users: SearchResult[]; error: string | null }> {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('id, email, role, created_at')
        .eq('role', role)
        .order('created_at', { ascending: false })

      if (error) {
        throw error
      }

      return { users: data || [], error: null }
    } catch (error) {
      return { 
        users: [], 
        error: error instanceof Error ? error.message : 'Failed to search by role' 
      }
    }
  }
}
