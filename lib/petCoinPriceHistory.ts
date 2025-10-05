import { supabase } from './supabase'

export interface PriceHistory {
  id: string
  coin_value_rupees: number
  previous_value_rupees: number | null
  percentage_change: number
  created_at: string
  updated_at: string
}

export interface PriceChangeResult {
  currentValue: number
  previousValue: number | null
  percentageChange: number
  error: string | null
}

export const petCoinPriceHistoryService = {
  async getCurrentPriceWithChange(): Promise<PriceChangeResult> {
    try {
      // Get current price from settings
      const { data: currentSettings, error: settingsError } = await supabase
        .from('pet_coin_settings')
        .select('coin_value_rupees, updated_at')
        .eq('is_active', true)
        .order('updated_at', { ascending: false })
        .limit(1)
        .single()

      if (settingsError) {
        return {
          currentValue: 1.00,
          previousValue: null,
          percentageChange: 0,
          error: settingsError.message
        }
      }

      const currentValue = currentSettings.coin_value_rupees

      // Get the most recent price history entry
      const { data: lastHistory, error: historyError } = await supabase
        .from('pet_coin_price_history')
        .select('coin_value_rupees, percentage_change')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (historyError) {
        return {
          currentValue,
          previousValue: null,
          percentageChange: 0,
          error: historyError.message
        }
      }

      let percentageChange = 0
      let previousValue = null

      if (lastHistory) {
        previousValue = lastHistory.coin_value_rupees
        if (previousValue !== currentValue) {
          percentageChange = ((currentValue - previousValue) / previousValue) * 100
        }
      }

      return {
        currentValue,
        previousValue,
        percentageChange,
        error: null
      }
    } catch (error) {
      return {
        currentValue: 1.00,
        previousValue: null,
        percentageChange: 0,
        error: error instanceof Error ? error.message : 'Failed to fetch price change'
      }
    }
  },

  async recordPriceChange(newValue: number, updatedBy: string): Promise<{ success: boolean; error: string | null }> {
    try {
      // Get the current price to calculate change
      const { data: currentSettings, error: settingsError } = await supabase
        .from('pet_coin_settings')
        .select('coin_value_rupees')
        .eq('is_active', true)
        .order('updated_at', { ascending: false })
        .limit(1)
        .single()

      let previousValue = null
      let percentageChange = 0

      if (!settingsError && currentSettings) {
        previousValue = currentSettings.coin_value_rupees
        if (previousValue !== newValue) {
          percentageChange = ((newValue - previousValue) / previousValue) * 100
        }
      }

      // Record the price change in history
      const { error: insertError } = await supabase
        .from('pet_coin_price_history')
        .insert({
          coin_value_rupees: newValue,
          previous_value_rupees: previousValue,
          percentage_change: percentageChange
        })

      if (insertError) {
        return { success: false, error: insertError.message }
      }

      return { success: true, error: null }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to record price change'
      }
    }
  },

  async getPriceHistory(limit: number = 10): Promise<{ history: PriceHistory[]; error: string | null }> {
    try {
      const { data, error } = await supabase
        .from('pet_coin_price_history')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit)

      if (error) {
        return { history: [], error: error.message }
      }

      // Return in descending order (newest first), caller can reverse if needed
      return { history: data || [], error: null }
    } catch (error) {
      return {
        history: [],
        error: error instanceof Error ? error.message : 'Failed to fetch price history'
      }
    }
  },

  async getAllPriceHistory(): Promise<{ history: PriceHistory[]; error: string | null }> {
    try {
      const { data, error } = await supabase
        .from('pet_coin_price_history')
        .select('*')
        .order('created_at', { ascending: true })

      if (error) {
        return { history: [], error: error.message }
      }

      return { history: data || [], error: null }
    } catch (error) {
      return {
        history: [],
        error: error instanceof Error ? error.message : 'Failed to fetch all price history'
      }
    }
  }
}
