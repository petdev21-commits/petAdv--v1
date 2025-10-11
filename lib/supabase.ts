import { createClient as createSupabaseClient } from '@supabase/supabase-js'

// Get environment variables with fallbacks for development
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://wwagbszbokxhqosintyb.supabase.co'
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind3YWdic3pib2t4aHFvc2ludHliIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTk1NjI4NTksImV4cCI6MjA3NTEzODg1OX0.K9MQ2WH80Jhbm9lQyZXVDmgcET_srWzChUaK_3OO76c'

// Create a singleton Supabase client with optimized settings
export const supabase = createSupabaseClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
    storage: typeof window !== 'undefined' ? window.localStorage : undefined,
  },
  global: {
    headers: {
      'x-application-name': 'pet-app',
    },
  },
  db: {
    schema: 'public',
  },
})

export type User = {
  id: string
  email: string
  role: string
  created_at?: string
  updated_at?: string
}

// Helper function to check if Supabase is configured
export function isSupabaseConfigured(): boolean {
  try {
    return !!(supabaseUrl && supabaseAnonKey && supabaseUrl !== 'your_supabase_url_here')
  } catch {
    return false
  }
}
