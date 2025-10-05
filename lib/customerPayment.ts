import { supabase } from './supabase'

export interface CustomerPayment {
  from_user_id: string
  to_user_id: string
  pet_coins_amount: number
  transfer_reason: string
  status: 'pending' | 'approved' | 'rejected'
  transaction_type: 'pet_coin_transfer'
}

export const customerPaymentService = {
  async createPayment(paymentData: Omit<CustomerPayment, 'status' | 'transaction_type'>): Promise<{ success: boolean; error: string | null; transactionId?: string }> {
    try {
      // Create transaction record for admin approval
      const { data, error } = await supabase
        .from('transactions')
        .insert({
          user_id: paymentData.from_user_id, // The sender
          from_user_id: paymentData.from_user_id,
          to_user_id: paymentData.to_user_id,
          pet_coins_amount: paymentData.pet_coins_amount,
          transfer_reason: paymentData.transfer_reason,
          transaction_type: 'pet_coin_transfer',
          status: 'pending',
          description: `Customer payment: ${paymentData.transfer_reason}`,
          amount: paymentData.pet_coins_amount, // Required field
          currency: 'PET'
        })
        .select('id')
        .single()

      if (error) {
        console.error('Database error creating payment:', error)
        throw error
      }

      return { success: true, error: null, transactionId: data.id }
    } catch (error) {
      console.error('Customer payment service error:', error)
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Failed to create payment' 
      }
    }
  },

  async getCustomerPayments(userId: string): Promise<{ payments: any[]; error: string | null }> {
    try {
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .or(`from_user_id.eq.${userId},to_user_id.eq.${userId}`)
        .eq('transaction_type', 'pet_coin_transfer')
        .order('created_at', { ascending: false })

      if (error) {
        throw error
      }

      return { payments: data || [], error: null }
    } catch (error) {
      return { 
        payments: [], 
        error: error instanceof Error ? error.message : 'Failed to fetch payments' 
      }
    }
  }
}
