import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://wwagbszbokxhqosintyb.supabase.co'
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind3YWdic3pib2t4aHFvc2ludHliIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTk1NjI4NTksImV4cCI6MjA3NTEzODg1OX0.K9MQ2WH80Jhbm9lQyZXVDmgcET_srWzChUaK_3OO76c'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export type User = {
  id: string
  email: string
  role: string
  created_at: string
  updated_at: string
}
