import { supabase } from './supabase'
import { petCoinPriceHistoryService } from './petCoinPriceHistory'

export interface PetCoinValue {
  id: string
  coin_value_rupees: number
  is_active: boolean
  created_at: string
  updated_at: string
  updated_by?: string
}

export interface PetCoinValueResult {
  success: boolean
  error?: string
  value?: PetCoinValue
}

export const petCoinValueService = {
  async getCurrentValue(): Promise<{ value: PetCoinValue | null; error: string | null }> {
    try {
      const { data, error } = await supabase
        .from('pet_coin_settings')
        .select('*')
        .eq('is_active', true)
        .order('updated_at', { ascending: false })
        .limit(1)

      if (error) {
        console.error('Database error:', error)
        return { value: null, error: error.message }
      }

      // Return first item or null if no data
      return { value: data && data.length > 0 ? data[0] : null, error: null }
    } catch (error) {
      console.error('Service error:', error)
      return { 
        value: null, 
        error: error instanceof Error ? error.message : 'Failed to fetch PET coin value' 
      }
    }
  },

  async updateValue(newValue: number, updatedBy: string): Promise<PetCoinValueResult> {
    try {
      // First, deactivate all current active values
      await supabase
        .from('pet_coin_settings')
        .update({ is_active: false })
        .eq('is_active', true)

      // Insert new value
      const { data, error } = await supabase
        .from('pet_coin_settings')
        .insert({
          coin_value_rupees: newValue,
          is_active: true,
          updated_by: updatedBy
        })
        .select()
        .single()

      if (error) {
        return { success: false, error: error.message }
      }

      // Record the price change in history
      await petCoinPriceHistoryService.recordPriceChange(newValue, updatedBy)

      return { success: true, value: data }
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : 'Failed to update PET coin value' 
      }
    }
  },

  async getValueHistory(): Promise<{ values: PetCoinValue[]; error: string | null }> {
    try {
      const { data, error } = await supabase
        .from('pet_coin_settings')
        .select(`
          *,
          updated_by_user:users!pet_coin_settings_updated_by_fkey(email)
        `)
        .order('updated_at', { ascending: false })
        .limit(20)

      if (error) {
        console.error('Database error:', error)
        return { values: [], error: error.message }
      }

      return { values: data || [], error: null }
    } catch (error) {
      console.error('Service error:', error)
      return { 
        values: [], 
        error: error instanceof Error ? error.message : 'Failed to fetch value history' 
      }
    }
  }
}
