'use client'

import { useAuth } from '@/contexts/AuthContext'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { petCoinValueService, type PetCoinValue } from '@/lib/petCoinValue'

export default function PetCoinValuePage() {
  const { user, loading, signOut } = useAuth()
  const router = useRouter()
  const [currentValue, setCurrentValue] = useState<PetCoinValue | null>(null)
  const [valueHistory, setValueHistory] = useState<PetCoinValue[]>([])
  const [newValue, setNewValue] = useState('')
  const [isUpdating, setIsUpdating] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    if (!loading && !user) {
      router.push('/signin')
    }
  }, [user, loading, router])

  useEffect(() => {
    if (user && user.role === 'admin') {
      // Set default value immediately to prevent loading state
      setCurrentValue({
        id: 'default',
        coin_value_rupees: 1.00,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      setNewValue('1.00')
      
      // Then try to fetch real value
      fetchCurrentValue()
      fetchValueHistory()
    }
  }, [user])

  const fetchCurrentValue = async () => {
    setIsLoading(true)
    
    // Add timeout to prevent infinite loading
    const timeout = setTimeout(() => {
      setIsLoading(false)
    }, 5000) // 5 second timeout
    
    try {
      const { value, error } = await petCoinValueService.getCurrentValue()
      
      clearTimeout(timeout) // Clear timeout on successful fetch
      
      if (error) {
        console.error('Error fetching current value:', error)
        // Set default value instead of showing error
        setCurrentValue({
          id: 'default',
          coin_value_rupees: 1.00,
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        setNewValue('1.00')
      } else {
        setCurrentValue(value)
        if (value) {
          setNewValue(value.coin_value_rupees.toString())
        } else {
          // Set default if no value found
          setCurrentValue({
            id: 'default',
            coin_value_rupees: 1.00,
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          })
          setNewValue('1.00')
        }
      }
    } catch (err) {
      console.error('Unexpected error:', err)
      // Set default value on error
      setCurrentValue({
        id: 'default',
        coin_value_rupees: 1.00,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      setNewValue('1.00')
    } finally {
      clearTimeout(timeout) // Clear timeout
      setIsLoading(false)
    }
  }

  const fetchValueHistory = async () => {
    try {
      const { values, error } = await petCoinValueService.getValueHistory()
      if (error) {
        console.error('Error fetching value history:', error)
      } else {
        setValueHistory(values)
      }
    } catch (err) {
      console.error('Unexpected error:', err)
    }
  }

  const handleUpdateValue = async (e: React.FormEvent) => {
    e.preventDefault()
    
    const value = parseFloat(newValue)
    if (isNaN(value) || value <= 0) {
      alert('Please enter a valid positive number')
      return
    }

    if (!user) return

    setIsUpdating(true)
    try {
      const result = await petCoinValueService.updateValue(value, user.id)
      if (result.success) {
        alert('PET coin value updated successfully!')
        await fetchCurrentValue()
        await fetchValueHistory()
      } else {
        alert(`Error updating value: ${result.error}`)
      }
    } catch (err) {
      console.error('Error updating value:', err)
      alert('An unexpected error occurred')
    } finally {
      setIsUpdating(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-indigo-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return null
  }

  if (user.role !== 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100">
        <div className="text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-2xl">🚫</span>
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Access Denied</h2>
          <p className="text-slate-600">You don't have permission to access this page.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Professional Header */}
      <nav className="bg-white shadow-lg border-b border-slate-200">
        <div className="px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => router.push('/dashboard')}
                className="flex items-center space-x-2 text-slate-600 hover:text-slate-900 transition-colors"
              >
                <span className="text-xl">←</span>
                <span className="font-medium">Back to Dashboard</span>
              </button>
              <div className="h-6 w-px bg-slate-300"></div>
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-gradient-to-br from-yellow-500 to-orange-600 rounded-xl flex items-center justify-center shadow-lg">
                  <span className="text-white font-bold text-lg">🪙</span>
                </div>
                <div>
                  <h1 className="text-xl font-bold text-slate-900">PET Coin Value</h1>
                  <p className="text-sm text-slate-500">Set exchange rate to rupees</p>
                </div>
              </div>
            </div>
            <button
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                signOut()
              }}
              className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
            >
              Sign Out
            </button>
          </div>
        </div>
      </nav>

      <main className="px-3 py-4">
        <div className="max-w-4xl mx-auto">
          {/* Current Value Card */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mb-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Current PET Coin Value</h2>
                <p className="text-sm text-slate-600">Set the exchange rate for PET coins to Indian Rupees</p>
              </div>
                <div className="w-12 h-12 bg-yellow-100 rounded-xl flex items-center justify-center">
                  <span className="text-2xl">🪙</span>
                </div>
            </div>

            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600"></div>
                <p className="ml-3 text-slate-600 text-sm">Loading current value...</p>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Display Current Value */}
                <div className="bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200 rounded-xl p-6">
                  <div className="text-center">
                    <div className="text-4xl font-bold text-yellow-800 mb-2">
                      ₹{currentValue?.coin_value_rupees || '0.00'}
                    </div>
                    <p className="text-yellow-700 font-medium">per PET Coin</p>
                    <p className="text-sm text-yellow-600 mt-1">
                      Last updated: {currentValue ? new Date(currentValue.updated_at).toLocaleString() : 'Never'}
                    </p>
                  </div>
                </div>

                {/* Update Form */}
                <form onSubmit={handleUpdateValue} className="space-y-4">
                  <div>
                    <label htmlFor="newValue" className="block text-sm font-medium text-slate-700 mb-2">
                      New Value (₹)
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <span className="text-slate-500 text-lg">₹</span>
                      </div>
                      <input
                        type="number"
                        id="newValue"
                        step="0.01"
                        min="0.01"
                        required
                        value={newValue}
                        onChange={(e) => setNewValue(e.target.value)}
                        className="w-full pl-8 pr-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-base"
                        placeholder="Enter new value"
                      />
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Enter the amount in Indian Rupees that 1 PET coin should be worth
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={isUpdating}
                    className="w-full bg-gradient-to-r from-yellow-500 to-orange-600 hover:from-yellow-600 hover:to-orange-700 disabled:from-yellow-300 disabled:to-orange-400 text-white py-3 px-6 rounded-lg font-medium transition-all duration-200 shadow-lg hover:shadow-xl flex items-center justify-center"
                  >
                    {isUpdating ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        Updating...
                      </>
                    ) : (
                      <>
                        <span className="mr-2">🪙</span>
                        Update PET Coin Value
                      </>
                    )}
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Value History */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">Value History</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Recent changes to PET coin value
                  </p>
                </div>
                <button
                  onClick={() => {
                    fetchCurrentValue()
                    fetchValueHistory()
                  }}
                  className="bg-indigo-500 hover:bg-indigo-600 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center space-x-1"
                >
                  <span>🔄</span>
                  <span className="hidden sm:inline">Refresh</span>
                </button>
              </div>
            </div>
            
            <div className="p-4">
              {valueHistory.length === 0 ? (
                <div className="text-center py-8">
                  <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-3">
                    <span className="text-2xl">📊</span>
                  </div>
                  <p className="text-slate-500 font-medium">No history found</p>
                  <p className="text-xs text-slate-400 mt-1">Value changes will appear here</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {valueHistory.map((entry, index) => (
                    <div key={entry.id} className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                            entry.is_active ? 'bg-green-100' : 'bg-slate-100'
                          }`}>
                            <span className={`text-sm font-bold ${
                              entry.is_active ? 'text-green-600' : 'text-slate-600'
                            }`}>
                              {index + 1}
                            </span>
                          </div>
                          <div>
                            <div className="flex items-center space-x-2">
                              <span className="font-semibold text-slate-900">
                                ₹{entry.coin_value_rupees}
                              </span>
                              {entry.is_active && (
                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                  Current
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500">
                              {new Date(entry.updated_at).toLocaleString()}
                            </p>
                          </div>
                        </div>
                        
                        <div className="text-right">
                          <div className="text-sm font-medium text-slate-700">
                            {entry.is_active ? 'Active' : 'Inactive'}
                          </div>
                          <div className="text-xs text-slate-500">
                            Updated by admin
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
