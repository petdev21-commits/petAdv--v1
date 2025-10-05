'use client'

import { useAuth } from '@/contexts/AuthContext'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { customerPaymentService } from '@/lib/customerPayment'
import { petCoinWalletService } from '@/lib/petCoinWallets'
import Link from 'next/link'

export default function PaymentHistoryPage() {
  const { user, loading, signOut } = useAuth()
  const router = useRouter()
  const [payments, setPayments] = useState<any[]>([])
  const [paymentsLoading, setPaymentsLoading] = useState(true)
  const [userWallet, setUserWallet] = useState<any>(null)
  const [dropdownOpen, setDropdownOpen] = useState(false)

  useEffect(() => {
    if (!loading && (!user || user.role !== 'customer')) {
      router.push('/signin')
    }
  }, [user, loading, router])

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement
      if (dropdownOpen && !target.closest('.user-dropdown')) {
        setDropdownOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [dropdownOpen])

  useEffect(() => {
    if (user && user.role === 'customer') {
      fetchPaymentHistory()
      fetchUserWallet()
    }
  }, [user])

  const fetchPaymentHistory = async () => {
    if (!user) return
    
    setPaymentsLoading(true)
    try {
      const { payments, error } = await customerPaymentService.getCustomerPayments(user.id)
      if (error) {
        console.error('Error fetching payment history:', error)
        setPayments([])
      } else {
        setPayments(payments || [])
      }
    } catch (err) {
      console.error('Unexpected error:', err)
      setPayments([])
    } finally {
      setPaymentsLoading(false)
    }
  }

  const fetchUserWallet = async () => {
    if (!user) return
    
    try {
      const { wallet, error } = await petCoinWalletService.getWalletByUserId(user.id)
      if (error || !wallet) {
        console.error('Error fetching user wallet:', error)
        setUserWallet({ balance: 0, user_id: user.id })
      } else {
        setUserWallet(wallet)
      }
    } catch (err) {
      console.error('Unexpected error fetching wallet:', err)
      setUserWallet({ balance: 0, user_id: user.id })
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

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved':
        return 'bg-green-100 text-green-800 border-green-200'
      case 'pending':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      case 'rejected':
        return 'bg-red-100 text-red-800 border-red-200'
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'approved':
        return '✅'
      case 'pending':
        return '⏳'
      case 'rejected':
        return '❌'
      default:
        return '❓'
    }
  }

  if (loading || !user || user.role !== 'customer') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-indigo-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Mobile-Optimized Header */}
      <nav className="bg-white shadow-lg border-b border-slate-200">
        <div className="px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Link href="/dashboard" className="flex items-center space-x-2 text-slate-600 hover:text-slate-900 transition-colors">
                <span className="text-xl">←</span>
                <span className="text-lg font-bold text-slate-900">Dashboard</span>
              </Link>
            </div>

            <div className="flex items-center space-x-3">
              {/* Wallet Balance in Navbar */}
              {userWallet && (
                <div className="hidden sm:flex items-center bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200 rounded-lg px-3 py-2 shadow-sm">
                  <span className="text-lg mr-2">🪙</span>
                  <div>
                    <p className="text-xs text-slate-600 font-medium">Wallet Balance</p>
                    <p className="text-sm font-bold text-indigo-900">
                      {formatCoins(userWallet.balance)} <span className="text-xs text-slate-600">PET</span>
                    </p>
                  </div>
                </div>
              )}

              {/* QR Code Button */}
              <Link 
                href="/qr-payment"
                className="flex items-center space-x-2 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 shadow-sm hover:shadow-md"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                </svg>
                <span className="hidden sm:inline">QR Pay</span>
              </Link>

              {/* User Dropdown Menu */}
              <div className="relative user-dropdown">
                <button
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="flex items-center space-x-2 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-lg text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
                >
                  <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center">
                    <span className="text-white text-xs font-bold">
                      {user.email?.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <span className="hidden md:inline">{user.email?.split('@')[0]}</span>
                  <svg 
                    className={`w-4 h-4 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} 
                    fill="none" 
                    stroke="currentColor" 
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {/* Dropdown Menu */}
                {dropdownOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-slate-200 py-2 z-50">
                    {/* User Info */}
                    <div className="px-4 py-3 border-b border-slate-200">
                      <p className="text-sm font-medium text-slate-900 truncate" title={user.email}>
                        {user.email}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800">
                          {user.role}
                        </span>
                      </p>
                    </div>

                    {/* Mobile Wallet Balance in Dropdown */}
                    {userWallet && (
                      <div className="sm:hidden px-4 py-3 border-b border-slate-200">
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-slate-600">Wallet Balance</span>
                          <span className="text-sm font-bold text-indigo-900">
                            {formatCoins(userWallet.balance)} 🪙
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Sign Out Button */}
                    <div className="px-2 py-2">
                      <button
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          setDropdownOpen(false)
                          signOut()
                        }}
                        className="w-full flex items-center space-x-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                        </svg>
                        <span className="font-medium">Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </nav>

      <main className="px-4 py-6">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Header Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
            <div className="flex items-center space-x-4 mb-4">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
                <span className="text-white text-xl">📊</span>
              </div>
              <div>
                <h2 className="text-2xl font-bold text-slate-900">Payment History</h2>
                <p className="text-sm text-slate-600">View all your sent and received payments</p>
              </div>
            </div>
            
            {/* Summary Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-blue-800">Total Payments</p>
                    <p className="text-2xl font-bold text-blue-900 mt-1">{payments.length}</p>
                  </div>
                  <span className="text-2xl">💸</span>
                </div>
              </div>
              
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-green-800">Approved</p>
                    <p className="text-2xl font-bold text-green-900 mt-1">
                      {payments.filter(p => p.status === 'approved').length}
                    </p>
                  </div>
                  <span className="text-2xl">✅</span>
                </div>
              </div>
              
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-yellow-800">Pending</p>
                    <p className="text-2xl font-bold text-yellow-900 mt-1">
                      {payments.filter(p => p.status === 'pending').length}
                    </p>
                  </div>
                  <span className="text-2xl">⏳</span>
                </div>
              </div>
            </div>
          </div>

          {/* Payment History List */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            {paymentsLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                <p className="ml-3 text-slate-600">Loading payment history...</p>
              </div>
            ) : payments.length === 0 ? (
              <div className="text-center py-8">
                <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <span className="text-2xl">📊</span>
                </div>
                <p className="text-slate-500 font-medium">No payment history found</p>
                <p className="text-sm text-slate-400 mt-1">Your payment history will appear here</p>
              </div>
            ) : (
              <div className="space-y-3">
                {payments.map((payment) => (
                  <div key={payment.id} className="bg-slate-50 rounded-xl border border-slate-200 overflow-hidden">
                    <div className="p-4">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex-1">
                          <div className="flex items-center space-x-3 mb-2">
                            <div className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium border ${getStatusColor(payment.status)}`}>
                              <span className="mr-1">{getStatusIcon(payment.status)}</span>
                              {payment.status.toUpperCase()}
                            </div>
                            <span className="text-sm text-slate-500">
                              {new Date(payment.created_at).toLocaleDateString()}
                            </span>
                          </div>
                          
                          <h3 className="font-semibold text-slate-900 text-base mb-2">
                            {payment.transfer_reason || payment.description}
                          </h3>
                          
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Payment Details */}
                            <div className="bg-white border border-slate-200 rounded-lg p-3">
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-sm font-medium text-slate-700">Amount</span>
                                <span className="text-lg font-bold text-slate-900">
                                  {formatCoins(payment.pet_coins_amount || 0)} 🪙
                                </span>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-sm font-medium text-slate-700">Type</span>
                                <span className="text-sm text-slate-600">
                                  {payment.from_user_id === user.id ? 'Sent' : 'Received'}
                                </span>
                              </div>
                            </div>
                            
                            {/* Transaction Info */}
                            <div className="bg-white border border-slate-200 rounded-lg p-3">
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-sm font-medium text-slate-700">Transaction ID</span>
                                <span className="text-xs text-slate-500 font-mono">
                                  {payment.id.substring(0, 8)}...
                                </span>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-sm font-medium text-slate-700">Created</span>
                                <span className="text-sm text-slate-600">
                                  {new Date(payment.created_at).toLocaleTimeString()}
                                </span>
                              </div>
                            </div>
                          </div>
                          
                          {payment.status === 'rejected' && payment.rejection_reason && (
                            <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg">
                              <p className="text-sm text-red-800">
                                <strong>Rejection Reason:</strong> {payment.rejection_reason}
                              </p>
                            </div>
                          )}
                          
                          {payment.status === 'approved' && payment.approved_at && (
                            <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                              <p className="text-sm text-green-800">
                                <strong>Approved:</strong> {new Date(payment.approved_at).toLocaleString()}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
