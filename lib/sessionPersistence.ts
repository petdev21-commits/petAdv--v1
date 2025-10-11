import { supabase } from './supabase'

export const sessionPersistence = {
  // Check if user has a valid session
  async hasValidSession(): Promise<boolean> {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      return !!session?.user
    } catch (error) {
      console.error('Error checking session:', error)
      return false
    }
  },

  // Refresh the current session
  async refreshSession(): Promise<boolean> {
    try {
      const { data, error } = await supabase.auth.refreshSession()
      if (error) {
        console.error('Error refreshing session:', error)
        return false
      }
      return !!data.session
    } catch (error) {
      console.error('Error refreshing session:', error)
      return false
    }
  },

  // Get current user from session
  async getCurrentUserFromSession() {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.user) return null

      // Fetch user data from our custom users table
      const { data: userData, error } = await supabase
        .from('users')
        .select('id, email, role')
        .eq('id', session.user.id)
        .single()

      if (error) {
        console.error('Error fetching user data:', error)
        return null
      }

      return userData
    } catch (error) {
      console.error('Error getting current user from session:', error)
      return null
    }
  }
}
