'use client'

import { useAuth } from '@/contexts/AuthContext'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { transactionService, type Transaction } from '@/lib/transactions'
import { petCoinWalletService } from '@/lib/petCoinWallets'
import AdminNavbar from '@/components/AdminNavbar'

export default function TransfersPage() {
  const { user, loading, signOut } = useAuth()
  const router = useRouter()
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [transactionsLoading, setTransactionsLoading] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectingId, setRejectingId] = useState<string | null>(null)
  const [walletBalances, setWalletBalances] = useState<Map<string, number>>(new Map())
  const [processingId, setProcessingId] = useState<string | null>(null)

  useEffect(() => {
    if (!loading && !user) {
      router.push('/signin')
    }
  }, [user, loading, router])

  useEffect(() => {
    if (user && user.role === 'admin') {
      fetchPendingTransactions()
    }
  }, [user])

  const fetchWalletBalances = async (userIds: string[]) => {
    const balances = new Map<string, number>()
    
    for (const userId of userIds) {
      try {
        const { wallet, error } = await petCoinWalletService.getWalletByUserId(userId)
        if (wallet) {
          balances.set(userId, wallet.balance)
        }
      } catch (err) {
        console.error(`Error fetching wallet for user ${userId}:`, err)
        balances.set(userId, 0)
      }
    }
    
    setWalletBalances(balances)
  }

  const fetchPendingTransactions = async () => {
    setTransactionsLoading(true)
    try {
      const { transactions, error } = await transactionService.getPendingTransactions()
      if (error) {
        console.error('Error fetching transactions:', error)
      } else {
        setTransactions(transactions)
        
        // Fetch wallet balances for all unique user IDs
        const allUserIds = new Set<string>()
        transactions.forEach(t => {
          if (t.from_user_id) allUserIds.add(t.from_user_id)
          if (t.to_user_id) allUserIds.add(t.to_user_id)
        })
        
        if (allUserIds.size > 0) {
          await fetchWalletBalances(Array.from(allUserIds))
        }
      }
    } catch (err) {
      console.error('Unexpected error:', err)
    } finally {
      setTransactionsLoading(false)
    }
  }

  const formatCoins = (amount: number) => {
    if (amount >= 10000000) {
      return `${(amount / 10000000).toFixed(2)}Cr`
    } else if (amount >= 100000) {
      return `${(amount / 100000).toFixed(2)}L`
    } else if (amount >= 1000) {
      return `${(amount / 1000).toFixed(2)}K`
    } else {
      return amount.toLocaleString()
    }
  }

  const handleApprove = async (transactionId: string) => {
    if (!user) return
    
    setProcessingId(transactionId)
    const { success, error } = await transactionService.approveTransaction(transactionId, user.id)
    setProcessingId(null)
    
    if (success) {
      await fetchPendingTransactions()
    } else {
      console.error('Error approving transaction:', error)
      alert(`Error: ${error}`)
    }
  }

  const handleReject = async (transactionId: string) => {
    if (!rejectReason.trim()) {
      alert('Please provide a reason for rejection')
      return
    }
    
    setProcessingId(transactionId)
    const { success, error } = await transactionService.rejectTransaction(transactionId, rejectReason)
    setProcessingId(null)
    
    if (success) {
      setRejectReason('')
      setRejectingId(null)
      await fetchPendingTransactions()
    } else {
      console.error('Error rejecting transaction:', error)
      alert(`Error: ${error}`)
    }
  }

  const totalCoins = transactions.reduce((sum, t) => sum + (t.pet_coins_amount || 0), 0)
  const totalValue = transactions.reduce((sum, t) => sum + (t.amount || 0), 0)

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
      <AdminNavbar 
        currentPage="transfers"
        pageTitle="Transfer Management"
        pageDescription="Review and approve PET Coin transfers"
        pageIcon="💸"
      />

      <main className="px-4 py-6 pb-24 max-w-7xl mx-auto">
        {/* Hero Stats Section */}
        <div className="mb-8">
          <div className="bg-gradient-to-r from-indigo-600 to-purple-700 rounded-3xl p-6 sm:p-8 text-white shadow-2xl">
            <div className="mb-6">
              <h1 className="text-2xl sm:text-3xl font-bold mb-2">Transfer Overview</h1>
              <p className="text-indigo-100 text-sm sm:text-base">Real-time pending transfer analytics</p>
            </div>
            
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/20">
                <div className="text-indigo-100 text-xs sm:text-sm mb-1">Pending</div>
                <div className="text-2xl sm:text-3xl font-bold">{transactions.length}</div>
                <div className="text-indigo-200 text-xs mt-1">Transfers</div>
              </div>
              
              <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/20">
                <div className="text-indigo-100 text-xs sm:text-sm mb-1">Total Coins</div>
                <div className="text-2xl sm:text-3xl font-bold">{formatCoins(totalCoins)}</div>
                <div className="text-indigo-200 text-xs mt-1">PET Coins</div>
              </div>
              
              <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/20">
                <div className="text-indigo-100 text-xs sm:text-sm mb-1">Total Value</div>
                <div className="text-2xl sm:text-3xl font-bold">₹{formatCoins(totalValue)}</div>
                <div className="text-indigo-200 text-xs mt-1">Rupees</div>
              </div>
              
              <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/20">
                <div className="text-indigo-100 text-xs sm:text-sm mb-1">Active Users</div>
                <div className="text-2xl sm:text-3xl font-bold">
                  {new Set(transactions.flatMap(t => [t.from_user_id, t.to_user_id]).filter(Boolean)).size}
                </div>
                <div className="text-indigo-200 text-xs mt-1">Unique</div>
              </div>
            </div>
          </div>
        </div>

        {/* Transfers List */}
        {transactionsLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
              <p className="mt-4 text-slate-600 font-medium">Loading transfers...</p>
            </div>
          </div>
        ) : transactions.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 text-center shadow-xl border border-slate-200">
            <div className="w-24 h-24 bg-gradient-to-br from-green-400 to-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg">
              <span className="text-5xl">✅</span>
            </div>
            <h3 className="text-2xl font-bold text-slate-900 mb-2">All Clear!</h3>
            <p className="text-slate-500 text-lg">No pending transfers at the moment</p>
            <p className="text-slate-400 text-sm mt-2">You're doing great! 🎉</p>
          </div>
        ) : (
          <div className="space-y-6">
            {transactions.map((transaction, index) => (
              <div 
                key={transaction.id} 
                className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden transform transition-all duration-300 hover:shadow-2xl"
              >
                {/* Header */}
                <div className="bg-gradient-to-r from-slate-50 to-slate-100 px-6 py-4 border-b border-slate-200">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center text-white font-bold shadow-lg">
                        #{index + 1}
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-lg">
                          {transaction.transfer_reason || 'PET Coin Transfer'}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {new Date(transaction.created_at).toLocaleString('en-IN', {
                            dateStyle: 'medium',
                            timeStyle: 'short'
                          })}
                        </p>
                      </div>
                    </div>
                    <span className="px-3 py-1.5 bg-amber-100 text-amber-700 rounded-full text-xs font-semibold border border-amber-200">
                      Pending Review
                    </span>
                  </div>
                </div>

                <div className="p-6">
                  {/* Transfer Flow Visualization */}
                  <div className="mb-6">
                    <div className="relative">
                      {/* From User */}
                      <div className="bg-gradient-to-r from-blue-50 to-blue-100 border-2 border-blue-300 rounded-2xl p-5 mb-4">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center space-x-2 mb-3">
                              <span className="px-2 py-1 bg-blue-500 text-white rounded-lg text-xs font-bold">FROM</span>
                              <span className="text-blue-600 text-xs font-medium">Sender</span>
                            </div>
                            <div className="space-y-2">
                              <div className="flex items-center space-x-2">
                                <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-sm font-bold">
                                  {(transaction.from_user_email?.[0] || 'U').toUpperCase()}
                                </div>
                                <div>
                                  <p className="font-semibold text-slate-900 text-sm">
                                    {transaction.from_user_email || 'Unknown User'}
                                  </p>
                                  {transaction.from_franchise_partner_name && (
                                    <p className="text-xs text-blue-600">
                                      📍 {transaction.from_franchise_partner_name}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center space-x-2 text-sm">
                                <span className="text-slate-600">Current Balance:</span>
                                <span className="font-bold text-blue-700">
                                  {formatCoins(walletBalances.get(transaction.from_user_id || '') || 0)} 🪙
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Arrow and Amount */}
                      <div className="flex items-center justify-center -my-2 relative z-10">
                        <div className="bg-gradient-to-r from-purple-500 to-pink-600 text-white rounded-2xl px-6 py-3 shadow-xl border-4 border-white">
                          <div className="text-center">
                            <div className="text-xs font-medium mb-1">Transfer Amount</div>
                            <div className="text-2xl font-bold">{transaction.pet_coins_amount || 0} 🪙</div>
                            <div className="text-xs mt-1 opacity-90">≈ ₹{(transaction.amount || 0).toLocaleString()}</div>
                          </div>
                        </div>
                      </div>
                      
                      <div className="text-center text-3xl my-2">⬇️</div>

                      {/* To User */}
                      <div className="bg-gradient-to-r from-green-50 to-emerald-100 border-2 border-green-300 rounded-2xl p-5 mt-4">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center space-x-2 mb-3">
                              <span className="px-2 py-1 bg-green-500 text-white rounded-lg text-xs font-bold">TO</span>
                              <span className="text-green-600 text-xs font-medium">Receiver</span>
                            </div>
                            <div className="space-y-2">
                              <div className="flex items-center space-x-2">
                                <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center text-white text-sm font-bold">
                                  {(transaction.to_user_email?.[0] || 'U').toUpperCase()}
                                </div>
                                <div>
                                  <p className="font-semibold text-slate-900 text-sm">
                                    {transaction.to_user_email || 'Unknown User'}
                                  </p>
                                  {transaction.to_franchise_partner_name && (
                                    <p className="text-xs text-green-600">
                                      📍 {transaction.to_franchise_partner_name}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center space-x-2 text-sm">
                                <span className="text-slate-600">Current Balance:</span>
                                <span className="font-bold text-green-700">
                                  {formatCoins(walletBalances.get(transaction.to_user_id || '') || 0)} 🪙
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Additional Info */}
                  {transaction.description && (
                    <div className="bg-slate-50 rounded-2xl p-4 mb-6 border border-slate-200">
                      <p className="text-xs text-slate-500 mb-1 font-medium">Description</p>
                      <p className="text-sm text-slate-700">{transaction.description}</p>
                    </div>
                  )}

                  {/* Action Buttons */}
                  {rejectingId === transaction.id ? (
                    <div className="bg-red-50 rounded-2xl p-6 border-2 border-red-200">
                      <label className="block text-sm font-bold text-red-900 mb-3">
                        ⚠️ Rejection Reason
                      </label>
                      <textarea
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        className="w-full p-4 border-2 border-red-300 rounded-xl text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500 bg-white"
                        rows={3}
                        placeholder="Provide a clear reason for rejecting this transfer..."
                      />
                      <div className="grid grid-cols-2 gap-3 mt-4">
                        <button
                          onClick={() => handleReject(transaction.id)}
                          disabled={processingId === transaction.id}
                          className="bg-red-600 hover:bg-red-700 disabled:bg-red-300 text-white py-3 px-6 rounded-xl font-semibold text-sm transition-all shadow-lg disabled:cursor-not-allowed"
                        >
                          {processingId === transaction.id ? '⏳ Processing...' : '✓ Confirm Reject'}
                        </button>
                        <button
                          onClick={() => {
                            setRejectingId(null)
                            setRejectReason('')
                          }}
                          disabled={processingId === transaction.id}
                          className="bg-slate-500 hover:bg-slate-600 disabled:bg-slate-300 text-white py-3 px-6 rounded-xl font-semibold text-sm transition-all shadow-lg"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-4">
                      <button
                        onClick={() => handleApprove(transaction.id)}
                        disabled={processingId === transaction.id}
                        className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 disabled:from-green-300 disabled:to-emerald-300 text-white py-4 px-6 rounded-xl font-bold text-sm transition-all shadow-lg hover:shadow-xl transform hover:scale-105 disabled:transform-none disabled:cursor-not-allowed flex items-center justify-center space-x-2"
                      >
                        <span className="text-lg">✓</span>
                        <span>{processingId === transaction.id ? 'Processing...' : 'Approve Transfer'}</span>
                      </button>
                      <button
                        onClick={() => setRejectingId(transaction.id)}
                        disabled={processingId === transaction.id}
                        className="bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700 disabled:from-red-300 disabled:to-rose-300 text-white py-4 px-6 rounded-xl font-bold text-sm transition-all shadow-lg hover:shadow-xl transform hover:scale-105 disabled:transform-none disabled:cursor-not-allowed flex items-center justify-center space-x-2"
                      >
                        <span className="text-lg">✕</span>
                        <span>Reject Transfer</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
