import { supabase } from './supabase'

export interface PetCoinWallet {
  id: string
  user_id: string
  balance: number
  created_at: string
  updated_at: string
  user_email?: string
  user_role?: string
}

export interface WalletResult {
  success: boolean
  error?: string
  wallet?: PetCoinWallet
}

export const petCoinWalletService = {
  async getAllWallets(): Promise<{ wallets: PetCoinWallet[]; error: string | null }> {
    try {
      const { data, error } = await supabase
        .from('pet_coin_wallets')
        .select(`
          id, user_id, balance, created_at, updated_at,
          user:users!pet_coin_wallets_user_id_fkey(email, role)
        `)
        .order('balance', { ascending: false })

      if (error) {
        console.error('Database error:', error)
        return { wallets: [], error: error.message }
      }

      // Transform the data to include user info
      const wallets = (data || []).map(wallet => ({
        ...wallet,
        user_email: wallet.user?.email || 'Unknown',
        user_role: wallet.user?.role || 'Unknown'
      }))

      return { wallets, error: null }
    } catch (error) {
      console.error('Service error:', error)
      return { 
        wallets: [], 
        error: error instanceof Error ? error.message : 'Failed to fetch wallets' 
      }
    }
  },

  async getWalletByUserId(userId: string): Promise<{ wallet: PetCoinWallet | null; error: string | null }> {
    try {
      const { data, error } = await supabase
        .from('pet_coin_wallets')
        .select(`
          id, user_id, balance, created_at, updated_at,
          user:users!pet_coin_wallets_user_id_fkey(email, role)
        `)
        .eq('user_id', userId)
        .maybeSingle()

      if (error) {
        console.error('Database error:', error)
        return { wallet: null, error: error.message }
      }

      if (!data) {
        // No wallet found, return null without error
        return { wallet: null, error: null }
      }

      const wallet = {
        ...data,
        user_email: data.user?.email || 'Unknown',
        user_role: data.user?.role || 'Unknown'
      }

      return { wallet, error: null }
    } catch (error) {
      console.error('Service error:', error)
      return { 
        wallet: null, 
        error: error instanceof Error ? error.message : 'Failed to fetch wallet' 
      }
    }
  },

  async updateBalance(userId: string, newBalance: number): Promise<WalletResult> {
    try {
      const { data, error } = await supabase
        .from('pet_coin_wallets')
        .update({ 
          balance: newBalance,
          updated_at: new Date().toISOString()
        })
        .eq('user_id', userId)
        .select()
        .single()

      if (error) {
        return { success: false, error: error.message }
      }

      return { success: true, wallet: data }
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Failed to update balance' 
      }
    }
  },

  async addCoins(userId: string, amount: number): Promise<WalletResult> {
    try {
      // First get current balance
      const { wallet, error: fetchError } = await this.getWalletByUserId(userId)
      if (fetchError || !wallet) {
        return { success: false, error: 'Wallet not found' }
      }

      const newBalance = wallet.balance + amount
      return await this.updateBalance(userId, newBalance)
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Failed to add coins' 
      }
    }
  },

  async deductCoins(userId: string, amount: number): Promise<WalletResult> {
    try {
      // First get current balance
      const { wallet, error: fetchError } = await this.getWalletByUserId(userId)
      if (fetchError || !wallet) {
        return { success: false, error: 'Wallet not found' }
      }

      if (wallet.balance < amount) {
        return { success: false, error: 'Insufficient balance' }
      }

      const newBalance = wallet.balance - amount
      return await this.updateBalance(userId, newBalance)
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Failed to deduct coins' 
      }
    }
  },

  async transferCoins(fromUserId: string, toUserId: string, amount: number): Promise<WalletResult> {
    try {
      // Get sender wallet
      const { data: fromWallet, error: fromError } = await supabase
        .from('pet_coin_wallets')
        .select('balance')
        .eq('user_id', fromUserId)
        .single()

      if (fromError || !fromWallet) {
        return { success: false, error: 'Sender wallet not found' }
      }

      if (fromWallet.balance < amount) {
        return { success: false, error: 'Insufficient balance' }
      }

      // Deduct from sender
      const { error: deductError } = await supabase
        .from('pet_coin_wallets')
        .update({ 
          balance: fromWallet.balance - amount,
          updated_at: new Date().toISOString()
        })
        .eq('user_id', fromUserId)

      if (deductError) {
        return { success: false, error: deductError.message }
      }

      // Add to receiver (or create wallet if doesn't exist)
      const { data: toWallet, error: toWalletError } = await supabase
        .from('pet_coin_wallets')
        .select('balance')
        .eq('user_id', toUserId)
        .single()

      if (toWalletError && toWalletError.code !== 'PGRST116') {
        // If error is not "not found", return error
        return { success: false, error: toWalletError.message }
      }

      if (toWallet) {
        // Update existing wallet
        const { error: addError } = await supabase
          .from('pet_coin_wallets')
          .update({ 
            balance: toWallet.balance + amount,
            updated_at: new Date().toISOString()
          })
          .eq('user_id', toUserId)

        if (addError) {
          // Rollback: add back to sender
          await supabase
            .from('pet_coin_wallets')
            .update({ 
              balance: fromWallet.balance,
              updated_at: new Date().toISOString()
            })
            .eq('user_id', fromUserId)
          
          return { success: false, error: addError.message }
        }
      } else {
        // Create new wallet for receiver
        const { error: createError } = await supabase
          .from('pet_coin_wallets')
          .insert({
            user_id: toUserId,
            balance: amount
          })

        if (createError) {
          // Rollback: add back to sender
          await supabase
            .from('pet_coin_wallets')
            .update({ 
              balance: fromWallet.balance,
              updated_at: new Date().toISOString()
            })
            .eq('user_id', fromUserId)
          
          return { success: false, error: createError.message }
        }
      }

      return { success: true }
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Failed to transfer coins' 
      }
    }
  },

  async getTotalCoinsInCirculation(): Promise<{ total: number; error: string | null }> {
    try {
      const { data, error } = await supabase
        .from('pet_coin_wallets')
        .select('balance')

      if (error) {
        return { total: 0, error: error.message }
      }

      const total = (data || []).reduce((sum, wallet) => sum + wallet.balance, 0)
      return { total, error: null }
    } catch (error) {
      return { 
        total: 0, 
        error: error instanceof Error ? error.message : 'Failed to calculate total' 
      }
    }
  },

  async createWalletForUser(userId: string): Promise<WalletResult> {
    try {
      // Check if wallet already exists
      const { data: existingWallet, error: checkError } = await supabase
        .from('pet_coin_wallets')
        .select('id')
        .eq('user_id', userId)
        .maybeSingle()

      if (checkError) {
        console.error('Error checking existing wallet:', checkError)
        return { success: false, error: checkError.message }
      }

      if (existingWallet) {
        // Wallet already exists, return it
        const { wallet, error: fetchError } = await this.getWalletByUserId(userId)
        if (fetchError) {
          console.error('Error fetching existing wallet:', fetchError)
          return { success: false, error: fetchError }
        }
        return { success: true, wallet: wallet! }
      }

      // Create new wallet with 0 balance
      const { data, error } = await supabase
        .from('pet_coin_wallets')
        .insert({
          user_id: userId,
          balance: 0.00
        })
        .select()
        .single()

      if (error) {
        console.error('Error creating wallet:', error)
        return { success: false, error: error.message }
      }

      return { success: true, wallet: data }
    } catch (error) {
      console.error('Unexpected error creating wallet:', error)
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Failed to create wallet' 
      }
    }
  }
}
