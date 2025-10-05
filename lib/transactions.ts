import { supabase } from './supabase'

export interface Transaction {
  id: string
  user_id: string
  amount: number
  currency: string
  description: string
  status: 'pending' | 'approved' | 'rejected'
  transaction_type: 'payment' | 'refund' | 'withdrawal' | 'deposit' | 'pet_coin_transfer'
  created_at: string
  updated_at: string
  approved_by?: string
  approved_at?: string
  rejection_reason?: string
  user_email?: string
  // PET Coin Transfer fields
  from_user_id?: string
  to_user_id?: string
  pet_coins_amount?: number
  from_franchise_partner_id?: string
  to_franchise_partner_id?: string
  transfer_reason?: string
  from_user_email?: string
  to_user_email?: string
  from_franchise_partner_name?: string
  to_franchise_partner_name?: string
}

export const transactionService = {
  async getPendingTransactions(): Promise<{ transactions: Transaction[]; error: string | null }> {
    try {
      // Get only PET coin transfer transactions
      const { data: transactions, error: transactionsError } = await supabase
        .from('transactions')
        .select('*')
        .eq('status', 'pending')
        .eq('transaction_type', 'pet_coin_transfer')
        .order('created_at', { ascending: false })

      if (transactionsError) {
        console.error('Supabase error:', transactionsError)
        throw transactionsError
      }

      if (!transactions || transactions.length === 0) {
        return { transactions: [], error: null }
      }

      // Get all unique user IDs from transactions (including from_user_id and to_user_id)
      const allUserIds = new Set()
      transactions.forEach(t => {
        if (t.user_id) allUserIds.add(t.user_id)
        if (t.from_user_id) allUserIds.add(t.from_user_id)
        if (t.to_user_id) allUserIds.add(t.to_user_id)
      })
      
      // Get all unique franchise partner IDs
      const allFranchiseIds = new Set()
      transactions.forEach(t => {
        if (t.from_franchise_partner_id) allFranchiseIds.add(t.from_franchise_partner_id)
        if (t.to_franchise_partner_id) allFranchiseIds.add(t.to_franchise_partner_id)
      })

      // Fetch all users in one query
      const { data: users, error: usersError } = await supabase
        .from('users')
        .select('id, email')
        .in('id', Array.from(allUserIds))

      if (usersError) {
        console.warn('Error fetching users:', usersError)
      }

      // Fetch all franchise partners in one query
      const { data: franchisePartners, error: franchiseError } = await supabase
        .from('franchise_partners')
        .select('id, name')
        .in('id', Array.from(allFranchiseIds))

      if (franchiseError) {
        console.warn('Error fetching franchise partners:', franchiseError)
      }

      // Create maps for quick lookups
      const userEmailMap = new Map()
      if (users) {
        users.forEach(user => {
          userEmailMap.set(user.id, user.email)
        })
      }

      const franchiseNameMap = new Map()
      if (franchisePartners) {
        franchisePartners.forEach(partner => {
          franchiseNameMap.set(partner.id, partner.name)
        })
      }

      // Combine transactions with all related data
      const transactionsWithData = transactions.map(transaction => ({
        ...transaction,
        user_email: userEmailMap.get(transaction.user_id) || 'Unknown',
        from_user_email: transaction.from_user_id ? userEmailMap.get(transaction.from_user_id) || 'Unknown' : undefined,
        to_user_email: transaction.to_user_id ? userEmailMap.get(transaction.to_user_id) || 'Unknown' : undefined,
        from_franchise_partner_name: transaction.from_franchise_partner_id ? franchiseNameMap.get(transaction.from_franchise_partner_id) || 'Unknown' : undefined,
        to_franchise_partner_name: transaction.to_franchise_partner_id ? franchiseNameMap.get(transaction.to_franchise_partner_id) || 'Unknown' : undefined,
      }))

      return { transactions: transactionsWithData, error: null }
    } catch (error) {
      console.error('Transaction service error:', error)
      return { 
        transactions: [], 
        error: error instanceof Error ? error.message : 'Failed to fetch transactions' 
      }
    }
  },

  async approveTransaction(transactionId: string, adminUserId: string): Promise<{ success: boolean; error: string | null }> {
    try {
      // Use the database function to atomically transfer coins and approve transaction
      const { data, error } = await supabase.rpc('transfer_pet_coins_and_approve', {
        transaction_id: transactionId,
        admin_user_id: adminUserId
      })

      if (error) {
        console.error('Database function error:', error)
        throw error
      }

      if (!data) {
        throw new Error('Transaction approval failed - no data returned')
      }

      return { success: true, error: null }
    } catch (error) {
      console.error('Transaction approval error:', error)
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Failed to approve transaction' 
      }
    }
  },

  async rejectTransaction(transactionId: string, reason: string): Promise<{ success: boolean; error: string | null }> {
    try {
      const { error } = await supabase
        .from('transactions')
        .update({
          status: 'rejected',
          rejection_reason: reason,
          approved_at: new Date().toISOString()
        })
        .eq('id', transactionId)

      if (error) {
        throw error
      }

      return { success: true, error: null }
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Failed to reject transaction' 
      }
    }
  }
}
