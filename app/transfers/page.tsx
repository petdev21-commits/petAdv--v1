'use client'

import { useAuth } from '@/contexts/AuthContext'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { transactionService, type Transaction } from '@/lib/transactions'
import { petCoinWalletService } from '@/lib/petCoinWallets'

export default function TransfersPage() {
  const { user, loading, signOut } = useAuth()
  const router = useRouter()
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [transactionsLoading, setTransactionsLoading] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [rejectingId, setRejectingId] = useState<string | null>(null)
  const [walletBalances, setWalletBalances] = useState<Map<string, number>>(new Map())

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
        alert(`Error loading transactions: ${error}`)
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
      alert('An unexpected error occurred while loading transactions')
    } finally {
      setTransactionsLoading(false)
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

  const handleApprove = async (transactionId: string) => {
    if (!user) {
      alert('User not found')
      return
    }
    
    const { success, error } = await transactionService.approveTransaction(transactionId, user.id)
    if (success) {
      await fetchPendingTransactions()
      alert('Transaction approved and PET coins transferred successfully!')
    } else {
      console.error('Error approving transaction:', error)
      alert(`Error approving transaction: ${error}`)
    }
  }

  const handleReject = async (transactionId: string) => {
    if (!rejectReason.trim()) {
      alert('Please provide a reason for rejection')
      return
    }
    
    const { success, error } = await transactionService.rejectTransaction(transactionId, rejectReason)
    if (success) {
      setRejectReason('')
      setRejectingId(null)
      await fetchPendingTransactions()
    } else {
      console.error('Error rejecting transaction:', error)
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
                <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
                  <span className="text-white font-bold text-lg">🪙</span>
                </div>
                <div>
                  <h1 className="text-xl font-bold text-slate-900">PET Coin Transfers</h1>
                  <p className="text-sm text-slate-500">Manage pending transfers</p>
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

      <main className="px-4 py-8">
        <div className="max-w-4xl mx-auto">
          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-600">Pending Transfers</p>
                  <p className="text-3xl font-bold text-slate-900">{transactions.length}</p>
                </div>
                <div className="w-12 h-12 bg-amber-100 rounded-xl flex items-center justify-center">
                  <span className="text-2xl">⏳</span>
                </div>
              </div>
            </div>
            
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-600">Total PET Coins</p>
                  <p className="text-3xl font-bold text-slate-900">
                    {transactions.reduce((sum, t) => sum + (t.pet_coins_amount || 0), 0).toLocaleString()}
                  </p>
                </div>
                <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
                  <span className="text-2xl">🪙</span>
                </div>
              </div>
            </div>
            
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-600">Unique Users</p>
                  <p className="text-3xl font-bold text-slate-900">
                    {new Set(transactions.flatMap(t => [t.from_user_id, t.to_user_id]).filter(Boolean)).size}
                  </p>
                </div>
                <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                  <span className="text-2xl">👥</span>
                </div>
              </div>
            </div>
          </div>

          {/* Transfers List */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Pending Transfers</h2>
                  <p className="text-sm text-slate-600 mt-1">
                    {transactions.length} transfer{transactions.length !== 1 ? 's' : ''} awaiting approval
                  </p>
                </div>
                <button
                  onClick={fetchPendingTransactions}
                  className="bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2"
                >
                  <span>🔄</span>
                  <span>Refresh</span>
                </button>
              </div>
            </div>
            
            <div className="p-6">
              {transactionsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                  <p className="ml-3 text-slate-600">Loading transfers...</p>
                </div>
              ) : transactions.length === 0 ? (
                <div className="text-center py-12">
                  <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <span className="text-3xl">✅</span>
                  </div>
                  <p className="text-slate-500 font-medium text-lg">No pending transfers</p>
                  <p className="text-sm text-slate-400 mt-1">All caught up! 🎉</p>
                </div>
              ) : (
                <div className="space-y-6">
                  {transactions.map((transaction) => (
                    <div key={transaction.id} className="bg-slate-50 rounded-xl border border-slate-200 overflow-hidden">
                      <div className="p-6">
                        <div className="flex items-start justify-between mb-4">
                          <div className="flex-1">
                            <div className="flex items-center justify-between mb-2">
                              <h3 className="font-semibold text-slate-900 text-lg">
                                PET Coin Transfer: {transaction.transfer_reason || transaction.description}
                              </h3>
                              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800">
                                Customer Payment
                              </span>
                            </div>
                            
                            {transaction.from_user_id && transaction.to_user_id ? (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {/* From User */}
                                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                                  <div className="flex items-center justify-between mb-2">
                                    <span className="text-sm font-medium text-blue-800">FROM</span>
                                    <span className="text-xs text-blue-600 bg-blue-100 px-2 py-1 rounded-full">Sender</span>
                                  </div>
                                  <div className="text-base font-medium text-blue-900 mb-1">
                                    {transaction.from_user_email || 'Unknown User'}
                                  </div>
                                  <div className="text-sm text-blue-700 mb-1">
                                    {transaction.from_franchise_partner_name ? `Franchise: ${transaction.from_franchise_partner_name}` : 'Direct Customer'}
                                  </div>
                                  <div className="text-sm font-medium text-blue-800">
                                    Balance: {formatCoins(walletBalances.get(transaction.from_user_id) || 0)} 🪙
                                  </div>
                                </div>

                                {/* To User */}
                                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                                  <div className="flex items-center justify-between mb-2">
                                    <span className="text-sm font-medium text-green-800">TO</span>
                                    <span className="text-xs text-green-600 bg-green-100 px-2 py-1 rounded-full">Receiver</span>
                                  </div>
                                  <div className="text-base font-medium text-green-900 mb-1">
                                    {transaction.to_user_email || 'Unknown User'}
                                  </div>
                                  <div className="text-sm text-green-700 mb-1">
                                    {transaction.to_franchise_partner_name ? `Franchise: ${transaction.to_franchise_partner_name}` : 'Direct Customer'}
                                  </div>
                                  <div className="text-sm font-medium text-green-800">
                                    Balance: {formatCoins(walletBalances.get(transaction.to_user_id) || 0)} 🪙
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                                <div className="text-sm text-yellow-800">
                                  ⚠️ Incomplete PET coin transfer data
                                </div>
                                <div className="text-xs text-yellow-600 mt-1">
                                  Missing sender or receiver information
                                </div>
                              </div>
                            )}

                            {/* PET Coins Amount */}
                            <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 mt-4">
                              <div className="flex items-center justify-between">
                                <span className="text-sm font-medium text-purple-800">PET COINS</span>
                                <span className="text-2xl font-bold text-purple-900">
                                  {transaction.pet_coins_amount || 0} 🪙
                                </span>
                              </div>
                            </div>
                            
                            <div className="flex items-center text-sm text-slate-500 mt-4">
                              <span className="w-2 h-2 bg-slate-400 rounded-full mr-2"></span>
                              {new Date(transaction.created_at).toLocaleDateString()} at {new Date(transaction.created_at).toLocaleTimeString()}
                            </div>
                          </div>
                        </div>
                        
                        {/* Action Buttons */}
                        <div className="flex space-x-3 mt-6">
                          <button
                            onClick={() => handleApprove(transaction.id)}
                            className="flex-1 bg-green-500 hover:bg-green-600 text-white py-3 px-6 rounded-lg font-medium text-sm transition-colors flex items-center justify-center shadow-sm"
                          >
                            <span className="mr-2">✓</span>
                            Approve Transfer
                          </button>
                          <button
                            onClick={() => setRejectingId(transaction.id)}
                            className="flex-1 bg-red-500 hover:bg-red-600 text-white py-3 px-6 rounded-lg font-medium text-sm transition-colors flex items-center justify-center shadow-sm"
                          >
                            <span className="mr-2">✕</span>
                            Reject Transfer
                          </button>
                        </div>
                        
                        {/* Rejection Form */}
                        {rejectingId === transaction.id && (
                          <div className="mt-6 p-6 bg-red-50 border border-red-200 rounded-lg">
                            <label htmlFor={`reject-reason-${transaction.id}`} className="block text-sm font-medium text-red-800 mb-3">
                              Reason for rejection:
                            </label>
                            <textarea
                              id={`reject-reason-${transaction.id}`}
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                              className="w-full p-4 border border-red-300 rounded-lg text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500"
                              rows={3}
                              placeholder="Enter reason for rejection..."
                            />
                            <div className="flex space-x-3 mt-4">
                              <button
                                onClick={() => handleReject(transaction.id)}
                                className="flex-1 bg-red-600 hover:bg-red-700 text-white py-3 px-6 rounded-lg text-sm font-medium shadow-sm"
                              >
                                Confirm Reject
                              </button>
                              <button
                                onClick={() => {
                                  setRejectingId(null)
                                  setRejectReason('')
                                }}
                                className="flex-1 bg-slate-500 hover:bg-slate-600 text-white py-3 px-6 rounded-lg text-sm font-medium shadow-sm"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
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
