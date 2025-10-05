'use client'

import { useAuth } from '@/contexts/AuthContext'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { petCoinWalletService, type PetCoinWallet } from '@/lib/petCoinWallets'
import { userManagementService } from '@/lib/userManagement'

export default function PetCoinWalletsPage() {
  const { user, loading, signOut } = useAuth()
  const router = useRouter()
  const [wallets, setWallets] = useState<PetCoinWallet[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [totalCoins, setTotalCoins] = useState(0)
  const [showTransferForm, setShowTransferForm] = useState(false)
  const [transferAmount, setTransferAmount] = useState('')
  const [selectedUser, setSelectedUser] = useState('')
  const [isTransferring, setIsTransferring] = useState(false)
  const [userSearchQuery, setUserSearchQuery] = useState('')

  useEffect(() => {
    if (!loading && !user) {
      router.push('/signin')
    }
  }, [user, loading, router])

  useEffect(() => {
    if (user && user.role === 'admin') {
      fetchWallets()
      fetchTotalCoins()
    }
  }, [user])

  const fetchWallets = async () => {
    setIsLoading(true)
    
    // Add timeout to prevent infinite loading
    const timeout = setTimeout(() => {
      setIsLoading(false)
    }, 5000)
    
    try {
      // First, get all users to ensure we have wallets for everyone
      const { users, error: usersError } = await userManagementService.getAllUsers()
      
      if (usersError) {
        console.error('Error fetching users:', usersError)
      } else if (users) {
        // Ensure all users have wallets
        for (const user of users) {
          await petCoinWalletService.createWalletForUser(user.id)
        }
      }
      
      // Now fetch all wallets
      const { wallets, error } = await petCoinWalletService.getAllWallets()
      
      clearTimeout(timeout)
      
      if (error) {
        console.error('Error fetching wallets:', error)
        setWallets([])
      } else {
        setWallets(wallets)
      }
    } catch (err) {
      console.error('Unexpected error:', err)
      setWallets([])
    } finally {
      clearTimeout(timeout)
      setIsLoading(false)
    }
  }

  const fetchTotalCoins = async () => {
    try {
      const { total, error } = await petCoinWalletService.getTotalCoinsInCirculation()
      if (error) {
        console.error('Error fetching total coins:', error)
      } else {
        setTotalCoins(total)
      }
    } catch (err) {
      console.error('Unexpected error fetching total coins:', err)
    }
  }

  const formatCoins = (amount: number) => {
    if (amount >= 10000000) { // 1 crore
      return `${(amount / 10000000).toFixed(2)}Cr`
    } else if (amount >= 100000) { // 1 lakh
      return `${(amount / 100000).toFixed(2)}L`
    } else if (amount >= 1000) { // 1 thousand
      return `${(amount / 1000).toFixed(2)}K`
    } else {
      return amount.toFixed(2)
    }
  }

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault()
    
    const amount = parseFloat(transferAmount)
    if (isNaN(amount) || amount <= 0) {
      alert('Please enter a valid positive amount')
      return
    }

    if (!selectedUser) {
      alert('Please select a user to transfer to')
      return
    }

    if (!user) return

    setIsTransferring(true)
    
    // Add timeout to prevent infinite loading
    const timeout = setTimeout(() => {
      setIsTransferring(false)
      alert('Transfer is taking too long. Please try again.')
    }, 10000) // 10 second timeout
    
    try {
      // Get company user ID
      const companyWallet = wallets.find(w => w.user_role === 'company')
      if (!companyWallet) {
        clearTimeout(timeout)
        setIsTransferring(false)
        alert('Company wallet not found')
        return
      }

      const result = await petCoinWalletService.transferCoins(companyWallet.user_id, selectedUser, amount)
      
      clearTimeout(timeout) // Clear timeout on successful completion
      
      if (result.success) {
        alert(`Successfully transferred ${formatCoins(amount)} PET coins!`)
        setTransferAmount('')
        setSelectedUser('')
        setShowTransferForm(false)
        // Refresh data in background without blocking UI
        fetchWallets()
        fetchTotalCoins()
      } else {
        alert(`Transfer failed: ${result.error}`)
      }
    } catch (err) {
      console.error('Transfer error:', err)
      alert('An unexpected error occurred during transfer')
    } finally {
      clearTimeout(timeout)
      setIsTransferring(false)
    }
  }

  // Get customers only (exclude company and admin)
  const customerWallets = wallets.filter(w => 
    w.user_role === 'customer'
  )

  // Filter users based on search query
  const filteredUsers = customerWallets.filter(wallet => {
    if (!userSearchQuery.trim()) return true
    
    const query = userSearchQuery.toLowerCase()
    return (
      wallet.user_email.toLowerCase().includes(query) ||
      wallet.user_role.toLowerCase().includes(query) ||
      wallet.user_email.toLowerCase().includes(query.replace(' ', '')) ||
      wallet.user_role.toLowerCase().includes(query.replace('-', ''))
    )
  })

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
                <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
                  <span className="text-white font-bold text-lg">🪙</span>
                </div>
                <div>
                  <h1 className="text-xl font-bold text-slate-900">PET Coin Wallets</h1>
                  <p className="text-sm text-slate-500">Manage user coin balances</p>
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
        <div className="max-w-6xl mx-auto">
          {/* Stats Cards - Mobile First */}
          <div className="grid grid-cols-1 gap-4 mb-6">
            {/* Mobile Stats Row */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-3">
                <div className="text-center">
                  <div className="w-6 h-6 bg-purple-100 rounded-lg flex items-center justify-center mx-auto mb-1">
                    <span className="text-sm">👥</span>
                  </div>
                  <p className="text-xs font-medium text-slate-600 mb-1">Wallets</p>
                  <p className="text-lg font-bold text-slate-900">{wallets.length}</p>
                </div>
              </div>
              
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-3">
                <div className="text-center">
                  <div className="w-6 h-6 bg-green-100 rounded-lg flex items-center justify-center mx-auto mb-1">
                    <span className="text-sm">🪙</span>
                  </div>
                  <p className="text-xs font-medium text-slate-600 mb-1">Total</p>
                  <p className="text-lg font-bold text-slate-900">{formatCoins(totalCoins)}</p>
                </div>
              </div>
              
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-3">
                <div className="text-center">
                  <div className="w-6 h-6 bg-blue-100 rounded-lg flex items-center justify-center mx-auto mb-1">
                    <span className="text-sm">🏢</span>
                  </div>
                  <p className="text-xs font-medium text-slate-600 mb-1">Company</p>
                  <p className="text-lg font-bold text-slate-900">
                    {formatCoins(wallets.find(w => w.user_role === 'company')?.balance || 0)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Transfer Coins Section - Mobile First */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 mb-6">
            <div className="mb-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Transfer Coins</h2>
                  <p className="text-xs text-slate-600">Send coins from company to customers</p>
                </div>
                <button
                  onClick={() => setShowTransferForm(!showTransferForm)}
                  className="bg-green-500 hover:bg-green-600 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                >
                  {showTransferForm ? 'Cancel' : 'Transfer'}
                </button>
              </div>
            </div>

            {showTransferForm && (
              <form onSubmit={handleTransfer} className="space-y-4">
                {/* Mobile Form Layout */}
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label htmlFor="userSearch" className="block text-sm font-medium text-slate-700">
                        Search & Select User
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          fetchWallets()
                          setSelectedUser('')
                          setUserSearchQuery('')
                        }}
                        className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-600 px-2 py-1 rounded transition-colors"
                      >
                        🔄 Refresh
                      </button>
                    </div>
                    
                    {/* Search Input */}
                    <div className="relative mb-3">
                      <input
                        type="text"
                        id="userSearch"
                        value={userSearchQuery}
                        onChange={(e) => setUserSearchQuery(e.target.value)}
                        className="w-full px-4 py-3 pl-10 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-base"
                        placeholder="Search by email or role (e.g., 'customer', 'franchise')"
                      />
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <span className="text-slate-400">🔍</span>
                      </div>
                    </div>

                    {/* User Selection */}
                    <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-lg bg-white">
                      {filteredUsers.length === 0 ? (
                        <div className="p-4 text-center text-slate-500">
                          <div className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-2">
                            <span className="text-sm">👤</span>
                          </div>
                          <p className="text-sm">
                            {userSearchQuery ? 'No users found matching your search' : 'No users available'}
                          </p>
                          {userSearchQuery && (
                            <button
                              type="button"
                              onClick={() => setUserSearchQuery('')}
                              className="text-xs text-indigo-600 hover:text-indigo-800 mt-1"
                            >
                              Clear search
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-1 p-2">
                          {filteredUsers.map((wallet) => (
                            <div
                              key={wallet.user_id}
                              className={`p-3 rounded-lg cursor-pointer transition-colors ${
                                selectedUser === wallet.user_id
                                  ? 'bg-indigo-50 border-2 border-indigo-200'
                                  : 'bg-slate-50 hover:bg-slate-100 border border-transparent'
                              }`}
                              onClick={() => setSelectedUser(wallet.user_id)}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center space-x-2 mb-1">
                                    <span className="font-medium text-slate-900 text-sm truncate">
                                      {wallet.user_email}
                                    </span>
                                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                                      wallet.user_role === 'customer' ? 'bg-blue-100 text-blue-800' :
                                      wallet.user_role === 'franchise' ? 'bg-green-100 text-green-800' :
                                      wallet.user_role === 'sub-franchise' ? 'bg-purple-100 text-purple-800' :
                                      wallet.user_role === 'channel_partner' ? 'bg-orange-100 text-orange-800' :
                                      'bg-slate-100 text-slate-800'
                                    }`}>
                                      {wallet.user_role === 'channel_partner' ? 'Channel' : 
                                       wallet.user_role === 'sub-franchise' ? 'Sub-Franchise' :
                                       wallet.user_role.charAt(0).toUpperCase() + wallet.user_role.slice(1)}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <span className="text-xs text-slate-500">
                                      ID: {wallet.id.substring(0, 8)}...
                                    </span>
                                    <span className="text-sm font-semibold text-slate-700">
                                      {formatCoins(wallet.balance)} 🪙
                                    </span>
                                  </div>
                                </div>
                                {selectedUser === wallet.user_id && (
                                  <div className="ml-2">
                                    <span className="text-indigo-600">✓</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Selected User Display */}
                    {selectedUser && (
                      <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                        <div className="flex items-center space-x-2">
                          <span className="text-green-600">✓</span>
                          <span className="text-sm font-medium text-green-800">
                            Selected: {filteredUsers.find(w => w.user_id === selectedUser)?.user_email}
                          </span>
                        </div>
                      </div>
                    )}

                    {customerWallets.length === 0 && (
                      <p className="text-xs text-slate-500 mt-1">
                        No users found. Try refreshing or check if users have been created.
                      </p>
                    )}
                  </div>
                  
                  <div>
                    <label htmlFor="transferAmount" className="block text-sm font-medium text-slate-700 mb-2">
                      Amount (PET Coins)
                    </label>
                    <input
                      type="number"
                      id="transferAmount"
                      step="0.01"
                      min="0.01"
                      required
                      value={transferAmount}
                      onChange={(e) => setTransferAmount(e.target.value)}
                      className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-base"
                      placeholder="Enter amount"
                    />
                  </div>
                </div>

                {/* Mobile Action Buttons */}
                <div className="flex space-x-3 pt-2">
                  <button
                    type="submit"
                    disabled={isTransferring}
                    className="flex-1 bg-green-500 hover:bg-green-600 disabled:bg-green-300 text-white py-3 px-4 rounded-lg font-medium transition-colors flex items-center justify-center"
                  >
                    {isTransferring ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        Transferring...
                      </>
                    ) : (
                      <>
                        <span className="mr-2">🪙</span>
                        Transfer Coins
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTransferForm(false)}
                    className="flex-1 bg-slate-500 hover:bg-slate-600 text-white py-3 px-4 rounded-lg font-medium transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Wallets List - Mobile First */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">All Wallets</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    {wallets.length} wallet{wallets.length !== 1 ? 's' : ''} in the system
                  </p>
                </div>
                <button
                  onClick={() => {
                    fetchWallets()
                    fetchTotalCoins()
                  }}
                  className="bg-indigo-500 hover:bg-indigo-600 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center space-x-1"
                >
                  <span>🔄</span>
                  <span className="hidden sm:inline">Refresh</span>
                </button>
              </div>
            </div>
            
            <div className="p-3">
              {isLoading ? (
                <div className="flex items-center justify-center py-6">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-indigo-600"></div>
                  <p className="ml-3 text-slate-600 text-sm">Loading wallets...</p>
                </div>
              ) : wallets.length === 0 ? (
                <div className="text-center py-6">
                  <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-2">
                    <span className="text-xl">🪙</span>
                  </div>
                  <p className="text-slate-500 font-medium">No wallets found</p>
                  <p className="text-xs text-slate-400 mt-1">Wallets will appear here</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {wallets.map((wallet) => (
                    <div key={wallet.id} className="bg-slate-50 border border-slate-200 rounded-lg p-3 hover:shadow-sm transition-shadow">
                      {/* Mobile Wallet Card Layout */}
                      <div className="flex items-center space-x-3">
                        {/* Avatar */}
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shadow-sm flex-shrink-0 ${
                          wallet.user_role === 'company' ? 'bg-gradient-to-br from-yellow-500 to-orange-600' :
                          wallet.balance > 0 ? 'bg-gradient-to-br from-green-500 to-emerald-600' :
                          'bg-gradient-to-br from-slate-400 to-slate-600'
                        }`}>
                          <span className="text-white font-bold text-xs">
                            {wallet.user_role === 'company' ? '🏢' : wallet.user_email.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        
                        {/* Wallet Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between mb-1">
                            <h4 className="font-semibold text-slate-900 text-sm truncate">{wallet.user_email}</h4>
                            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ml-2 flex-shrink-0 ${
                              wallet.user_role === 'company' ? 'bg-yellow-100 text-yellow-800' :
                              wallet.user_role === 'customer' ? 'bg-blue-100 text-blue-800' :
                              wallet.user_role === 'franchise' ? 'bg-green-100 text-green-800' :
                              wallet.user_role === 'sub-franchise' ? 'bg-purple-100 text-purple-800' :
                              wallet.user_role === 'channel_partner' ? 'bg-orange-100 text-orange-800' :
                              wallet.user_role === 'admin' ? 'bg-red-100 text-red-800' :
                              'bg-slate-100 text-slate-800'
                            }`}>
                              {wallet.user_role === 'channel_partner' ? 'Channel' : 
                               wallet.user_role === 'sub-franchise' ? 'Sub-Franchise' :
                               wallet.user_role === 'company' ? 'Company' :
                               wallet.user_role.charAt(0).toUpperCase() + wallet.user_role.slice(1)}
                            </span>
                          </div>
                          
                          <div className="flex items-center justify-between">
                            <p className="text-xs text-slate-500">
                              ID: {wallet.id.substring(0, 8)}...
                            </p>
                            <div className="text-right">
                              <div className="text-sm font-bold text-slate-900">
                                {formatCoins(wallet.balance)} 🪙
                              </div>
                              <div className="text-xs text-slate-500">
                                {wallet.balance > 0 ? 'Active' : 'Empty'}
                              </div>
                            </div>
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
