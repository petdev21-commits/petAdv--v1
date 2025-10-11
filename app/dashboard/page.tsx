'use client'

import { useAuth } from '@/contexts/AuthContext'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { transactionService, type Transaction } from '@/lib/transactions'
import { petCoinValueService } from '@/lib/petCoinValue'
import { petCoinWalletService } from '@/lib/petCoinWallets'
import { petCoinPriceHistoryService, type PriceHistory } from '@/lib/petCoinPriceHistory'
import Link from 'next/link'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts'

export default function Dashboard() {
  const { user, loading, signOut, refreshUser } = useAuth()
  const router = useRouter()
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [transactionsLoading, setTransactionsLoading] = useState(false)
  const [petCoinValue, setPetCoinValue] = useState<number>(1.00)
  const [petCoinChange, setPetCoinChange] = useState<number>(0)
  const [userWallet, setUserWallet] = useState<any>(null)
  const [priceHistory, setPriceHistory] = useState<PriceHistory[]>([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [dropdownOpen, setDropdownOpen] = useState(false)

  useEffect(() => {
    if (!loading && !user) {
      // User is not signed in, redirect to sign-in page
      router.push('/signin')
    }
  }, [user, loading, router])

  // Add session persistence check
  useEffect(() => {
    const checkSession = async () => {
      if (!user && !loading) {
        // Try to refresh the session
        await refreshUser()
      }
    }

    // Check session every 5 minutes
    const interval = setInterval(checkSession, 5 * 60 * 1000)
    return () => clearInterval(interval)
  }, [user, loading, refreshUser])

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement
      if (dropdownOpen && !target.closest('.relative')) {
        setDropdownOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [dropdownOpen])

  useEffect(() => {
    if (user && !loading) {
      // Delay all data fetching to prevent blocking sign-in
      setTimeout(() => {
        if (user.role === 'admin') {
          // Only fetch essential data for admin
          fetchPetCoinValue()
          // Delay transactions fetch even more
          setTimeout(() => fetchPendingTransactions(), 500)
        } else {
          // For customers, fetch their wallet and PET coin value
          fetchUserWallet()
          fetchPetCoinValueWithChange()
          fetchPriceHistory()
        }
      }, 200)
    }
  }, [user, loading])

  const fetchPetCoinValue = async () => {
    try {
      const { value, error } = await petCoinValueService.getCurrentValue()
      if (error) {
        console.error('Error fetching PET coin value:', error)
        // Keep default value of 1.00
      } else if (value) {
        setPetCoinValue(value.coin_value_rupees)
      }
    } catch (err) {
      console.error('Unexpected error fetching PET coin value:', err)
      // Keep default value of 1.00
    }
  }

  const fetchUserWallet = async () => {
    if (!user) return
    
    try {
      const { wallet, error } = await petCoinWalletService.getWalletByUserId(user.id)
      if (error) {
        console.error('Error fetching user wallet:', error)
        // Try to create a wallet for existing users who don't have one
        const { success, wallet: newWallet, error: createError } = await petCoinWalletService.createWalletForUser(user.id)
        if (success && newWallet) {
          setUserWallet(newWallet)
        } else {
          console.error('Error creating wallet for existing user:', createError)
          setUserWallet({ balance: 0, user_id: user.id })
        }
      } else if (wallet) {
        setUserWallet(wallet)
      } else {
        // No wallet exists, try to create one
        const { success, wallet: newWallet, error: createError } = await petCoinWalletService.createWalletForUser(user.id)
        if (success && newWallet) {
          setUserWallet(newWallet)
        } else {
          console.error('Error creating wallet for user:', createError)
          setUserWallet({ balance: 0, user_id: user.id })
        }
      }
    } catch (err) {
      console.error('Unexpected error fetching user wallet:', err)
      // Set default wallet on error
      setUserWallet({ balance: 0, user_id: user.id })
    }
  }

  const fetchPetCoinValueWithChange = async () => {
    try {
      const { currentValue, previousValue, percentageChange, error } = await petCoinPriceHistoryService.getCurrentPriceWithChange()
      
      if (error) {
        console.error('Error fetching PET coin value with change:', error)
        setPetCoinValue(1.00)
        setPetCoinChange(0)
      } else {
        setPetCoinValue(currentValue)
        setPetCoinChange(percentageChange)
      }
    } catch (err) {
      console.error('Unexpected error fetching PET coin value with change:', err)
      setPetCoinValue(1.00)
      setPetCoinChange(0)
    }
  }

  const fetchPriceHistory = async () => {
    setHistoryLoading(true)
    try {
      const { history, error } = await petCoinPriceHistoryService.getPriceHistory(30) // Get last 30 records
      
      if (error) {
        console.error('Error fetching price history:', error)
        setPriceHistory([])
      } else {
        // Reverse to show oldest to newest (left to right)
        setPriceHistory(history.reverse())
      }
    } catch (err) {
      console.error('Unexpected error fetching price history:', err)
      setPriceHistory([])
    } finally {
      setHistoryLoading(false)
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

  const fetchPendingTransactions = async () => {
    setTransactionsLoading(true)
    
    // Add timeout to prevent infinite loading
    const timeout = setTimeout(() => {
      setTransactionsLoading(false)
    }, 10000) // 10 second timeout
    
    try {
      const { transactions, error } = await transactionService.getPendingTransactions()
      
      clearTimeout(timeout) // Clear timeout on successful fetch
      
      if (error) {
        console.error('Error fetching transactions:', error)
        setTransactions([]) // Set empty array on error
      } else {
        setTransactions(transactions || [])
      }
    } catch (err) {
      console.error('Unexpected error:', err)
      setTransactions([]) // Set empty array on error
    } finally {
      clearTimeout(timeout) // Clear timeout
      setTransactionsLoading(false)
    }
  }


         if (loading) {
           return (
             <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100">
               <div className="text-center">
                 <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-indigo-600 mx-auto"></div>
                 <p className="mt-4 text-gray-600">Loading dashboard...</p>
               </div>
             </div>
           )
         }

  if (!user) {
    return null // Will redirect to sign-in
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Mobile-Optimized Header */}
      <nav className="bg-white shadow-lg border-b border-slate-200">
        <div className="px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-sm">P</span>
              </div>
              <div>
                <h1 className="text-lg font-bold text-slate-900">Pet App</h1>
                <p className="text-xs text-slate-500">
                  {user.role === 'admin' ? 'Admin Dashboard' : 'Customer Portal'}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              {/* Customer Wallet Balance in Navbar */}
              {user.role === 'customer' && userWallet && (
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

              {/* QR Code Button for Customers */}
              {user.role === 'customer' && (
                <Link 
                  href="/qr-payment"
                  className="flex items-center space-x-2 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 shadow-sm hover:shadow-md"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                  </svg>
                  <span className="hidden sm:inline">QR Pay</span>
                </Link>
              )}

              {/* User Dropdown Menu */}
              <div className="relative">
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
                    {user.role === 'customer' && userWallet && (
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

             <main className="px-4 py-8">
               {user.role === 'admin' ? (
                 <div className="max-w-6xl mx-auto">
                   {/* Professional Navigation Cards */}
                   <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
                     {/* PET Coin Transfers Card */}
                     <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden hover:shadow-xl transition-shadow">
                       <div className="p-8">
                         <div className="flex items-center space-x-4 mb-6">
                           <div className="w-16 h-16 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-2xl flex items-center justify-center shadow-lg">
                             <span className="text-white text-2xl">🪙</span>
                           </div>
                           <div>
                             <h2 className="text-2xl font-bold text-slate-900">PET Coin Transfers</h2>
                             <p className="text-slate-600">Manage pending transfers and approvals</p>
                           </div>
                         </div>
                         <div className="space-y-4">
                           <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                             <span className="text-sm font-medium text-slate-700">Pending Transfers</span>
                             {transactionsLoading ? (
                               <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600"></div>
                             ) : (
                               <span className="text-2xl font-bold text-slate-900">{transactions.length}</span>
                             )}
                           </div>
                           <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                             <span className="text-sm font-medium text-slate-700">Total PET Coins</span>
                             {transactionsLoading ? (
                               <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600"></div>
                             ) : (
                               <span className="text-2xl font-bold text-slate-900">
                                 {transactions.reduce((sum, t) => sum + (t.pet_coins_amount || 0), 0).toLocaleString()}
                               </span>
                             )}
                           </div>
                         </div>
                         <div className="flex space-x-2 mt-6">
                           <button
                             onClick={fetchPendingTransactions}
                             className="flex-1 bg-slate-500 hover:bg-slate-600 text-white py-2 px-4 rounded-lg text-sm font-medium transition-colors flex items-center justify-center"
                           >
                             <span className="mr-1">🔄</span>
                             Refresh
                           </button>
                           <button
                             onClick={() => router.push('/transfers')}
                             className="flex-1 bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white py-2 px-4 rounded-xl font-medium transition-all duration-200 shadow-lg hover:shadow-xl"
                           >
                             Manage →
                           </button>
                         </div>
                       </div>
                     </div>

                     {/* User Search Card */}
                     <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden hover:shadow-xl transition-shadow">
                       <div className="p-8">
                         <div className="flex items-center space-x-4 mb-6">
                           <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-cyan-600 rounded-2xl flex items-center justify-center shadow-lg">
                             <span className="text-white text-2xl">🔍</span>
                           </div>
                           <div>
                             <h2 className="text-2xl font-bold text-slate-900">User Search</h2>
                             <p className="text-slate-600">Search and manage all users</p>
                           </div>
                         </div>
                         <div className="space-y-4">
                           <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                             <span className="text-sm font-medium text-slate-700">Search Users</span>
                             <span className="text-2xl font-bold text-slate-900">All Roles</span>
                           </div>
                           <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                             <span className="text-sm font-medium text-slate-700">Filter by Role</span>
                             <span className="text-2xl font-bold text-slate-900">4 Types</span>
                           </div>
                         </div>
                         <button
                           onClick={() => router.push('/search')}
                           className="w-full mt-6 bg-gradient-to-r from-blue-500 to-cyan-600 hover:from-blue-600 hover:to-cyan-700 text-white py-3 px-6 rounded-xl font-medium transition-all duration-200 shadow-lg hover:shadow-xl"
                         >
                           Search Users →
                         </button>
                       </div>
                     </div>

                     {/* User Management Card */}
                     <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden hover:shadow-xl transition-shadow">
                       <div className="p-8">
                         <div className="flex items-center space-x-4 mb-6">
                           <div className="w-16 h-16 bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl flex items-center justify-center shadow-lg">
                             <span className="text-white text-2xl">👥</span>
                           </div>
                           <div>
                             <h2 className="text-2xl font-bold text-slate-900">User Management</h2>
                             <p className="text-slate-600">Add and manage users</p>
                           </div>
                         </div>
                         <div className="space-y-4">
                           <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                             <span className="text-sm font-medium text-slate-700">Add Users</span>
                             <span className="text-2xl font-bold text-slate-900">Any Role</span>
                           </div>
                           <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                             <span className="text-sm font-medium text-slate-700">Manage System</span>
                             <span className="text-2xl font-bold text-slate-900">Full Control</span>
                           </div>
                         </div>
                         <button
                           onClick={() => router.push('/users')}
                           className="w-full mt-6 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white py-3 px-6 rounded-xl font-medium transition-all duration-200 shadow-lg hover:shadow-xl"
                         >
                           Manage Users →
                         </button>
                       </div>
                     </div>

                     {/* PET Coin Value Card */}
                     <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden hover:shadow-xl transition-shadow">
                       <div className="p-8">
                         <div className="flex items-center space-x-4 mb-6">
                           <div className="w-16 h-16 bg-gradient-to-br from-yellow-500 to-orange-600 rounded-2xl flex items-center justify-center shadow-lg">
                             <span className="text-white text-2xl">🪙</span>
                           </div>
                           <div>
                             <h2 className="text-2xl font-bold text-slate-900">PET Coin Value</h2>
                             <p className="text-slate-600">Set exchange rate</p>
                           </div>
                         </div>
                         <div className="space-y-4">
                           <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                             <span className="text-sm font-medium text-slate-700">Current Rate</span>
                             <span className="text-2xl font-bold text-slate-900">₹{petCoinValue.toFixed(2)}</span>
                           </div>
                           <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                             <span className="text-sm font-medium text-slate-700">Manage Value</span>
                             <span className="text-2xl font-bold text-slate-900">Admin</span>
                           </div>
                         </div>
                         <button
                           onClick={() => router.push('/pet-coin-value')}
                           className="w-full mt-6 bg-gradient-to-r from-yellow-500 to-orange-600 hover:from-yellow-600 hover:to-orange-700 text-white py-3 px-6 rounded-xl font-medium transition-all duration-200 shadow-lg hover:shadow-xl"
                         >
                           Set Value →
                         </button>
                       </div>
                     </div>

                     {/* PET Coin Wallets Card */}
                     <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden hover:shadow-xl transition-shadow">
                       <div className="p-8">
                         <div className="flex items-center space-x-4 mb-6">
                           <div className="w-16 h-16 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-2xl flex items-center justify-center shadow-lg">
                             <span className="text-white text-2xl">🪙</span>
                           </div>
                           <div>
                             <h2 className="text-2xl font-bold text-slate-900">PET Coin Wallets</h2>
                             <p className="text-slate-600">Manage user balances</p>
                           </div>
                         </div>
                         <div className="space-y-4">
                           <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                             <span className="text-sm font-medium text-slate-700">User Wallets</span>
                             <span className="text-2xl font-bold text-slate-900">All Users</span>
                           </div>
                           <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                             <span className="text-sm font-medium text-slate-700">Company Balance</span>
                             <span className="text-2xl font-bold text-slate-900">100Cr</span>
                           </div>
                         </div>
                         <button
                           onClick={() => router.push('/pet-coin-wallets')}
                           className="w-full mt-6 bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 text-white py-3 px-6 rounded-xl font-medium transition-all duration-200 shadow-lg hover:shadow-xl"
                         >
                           Manage Wallets →
                         </button>
                       </div>
                     </div>
                   </div>

                 </div>
              ) : (
                <div className="max-w-6xl mx-auto">
                  {/* PET Coin Price History Graph */}
                  <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6 mb-8">
                    <div className="flex items-center space-x-4 mb-6">
                      <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
                        <span className="text-white text-xl">📈</span>
                      </div>
                      <div>
                        <h2 className="text-2xl font-bold text-slate-900">Price History</h2>
                        <p className="text-sm text-slate-600">1 PET Coin value over time</p>
                      </div>
                    </div>

                    {historyLoading ? (
                      <div className="flex items-center justify-center py-12">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                        <p className="ml-3 text-slate-600">Loading price history...</p>
                      </div>
                    ) : priceHistory.length === 0 ? (
                      <div className="text-center py-12">
                        <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                          <span className="text-2xl">📊</span>
                        </div>
                        <p className="text-slate-500 font-medium">No price history available yet</p>
                        <p className="text-sm text-slate-400 mt-1">Price history will appear as values are updated</p>
                      </div>
                    ) : (
                      <div className="w-full h-80">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart
                            data={priceHistory.map(item => ({
                              date: new Date(item.created_at).toLocaleDateString('en-IN', { 
                                month: 'short', 
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                              }),
                              price: item.coin_value_rupees,
                              change: item.percentage_change
                            }))}
                            margin={{ top: 10, right: 30, left: 0, bottom: 0 }}
                          >
                            <defs>
                              <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.8}/>
                                <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis 
                              dataKey="date" 
                              stroke="#64748b"
                              style={{ fontSize: '12px' }}
                              angle={-45}
                              textAnchor="end"
                              height={80}
                            />
                            <YAxis 
                              stroke="#64748b"
                              style={{ fontSize: '12px' }}
                              tickFormatter={(value) => `₹${value.toFixed(2)}`}
                            />
                            <Tooltip 
                              contentStyle={{ 
                                backgroundColor: 'white', 
                                border: '2px solid #8b5cf6',
                                borderRadius: '12px',
                                padding: '12px',
                                boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'
                              }}
                              formatter={(value: number, name: string) => {
                                if (name === 'price') {
                                  return [`₹${value.toFixed(2)}`, 'Price']
                                }
                                if (name === 'change') {
                                  return [`${value >= 0 ? '+' : ''}${value.toFixed(2)}%`, 'Change']
                                }
                                return [value, name]
                              }}
                            />
                            <Area 
                              type="monotone" 
                              dataKey="price" 
                              stroke="#8b5cf6" 
                              strokeWidth={3}
                              fillOpacity={1} 
                              fill="url(#colorPrice)" 
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    )}

                    {/* Price Statistics */}
                    {priceHistory.length > 0 && (
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 pt-6 border-t border-slate-200">
                        <div className="text-center">
                          <p className="text-xs text-slate-600 font-medium mb-1">Current</p>
                          <p className="text-lg font-bold text-indigo-900">
                            ₹{priceHistory[priceHistory.length - 1]?.coin_value_rupees.toFixed(2)}
                          </p>
                        </div>
                        <div className="text-center">
                          <p className="text-xs text-slate-600 font-medium mb-1">Highest</p>
                          <p className="text-lg font-bold text-green-600">
                            ₹{Math.max(...priceHistory.map(h => h.coin_value_rupees)).toFixed(2)}
                          </p>
                        </div>
                        <div className="text-center">
                          <p className="text-xs text-slate-600 font-medium mb-1">Lowest</p>
                          <p className="text-lg font-bold text-red-600">
                            ₹{Math.min(...priceHistory.map(h => h.coin_value_rupees)).toFixed(2)}
                          </p>
                        </div>
                        <div className="text-center">
                          <p className="text-xs text-slate-600 font-medium mb-1">Records</p>
                          <p className="text-lg font-bold text-slate-900">
                            {priceHistory.length}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Customer Wallet Balance */}
                   <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 mb-8">
                     <div className="flex items-center justify-between">
                       <div className="flex items-center space-x-4">
                         <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
                           <span className="text-white text-xl">💰</span>
                         </div>
                         <div>
                           <h3 className="text-xl font-bold text-slate-900">Your Wallet</h3>
                           <p className="text-sm text-slate-600">PET Coin Balance</p>
                         </div>
                       </div>
                       
                       <div className="text-right">
                         <div className="text-3xl font-bold text-slate-900 mb-1">
                           {formatCoins(userWallet?.balance || 0)} 🪙
                         </div>
                         <div className="text-sm text-slate-600">
                           ≈ ₹{((userWallet?.balance || 0) * petCoinValue).toFixed(2)}
                         </div>
                       </div>
                     </div>
                   </div>

                   {/* Customer Financial Features */}
                   <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                     <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                       <div className="flex items-center mb-4">
                         <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center mr-3">
                           <span className="text-xl">💸</span>
                         </div>
                         <h3 className="text-lg font-semibold text-slate-900">Send Payment</h3>
                       </div>
                       <p className="text-slate-600 text-sm mb-4">Send PET coins to other customers.</p>
                       <Link href="/customer-payment" className="w-full bg-purple-500 hover:bg-purple-600 text-white py-2 px-4 rounded-lg text-sm font-medium transition-colors inline-block text-center">
                         Send Coins
                       </Link>
                     </div>
                     
                     <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                       <div className="flex items-center mb-4">
                         <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center mr-3">
                           <span className="text-xl">📊</span>
                         </div>
                         <h3 className="text-lg font-semibold text-slate-900">Payment History</h3>
                       </div>
                       <p className="text-slate-600 text-sm mb-4">View all your sent and received payments.</p>
                       <Link href="/payment-history" className="w-full bg-blue-500 hover:bg-blue-600 text-white py-2 px-4 rounded-lg text-sm font-medium transition-colors inline-block text-center">
                         View History
                       </Link>
                     </div>
                     
                     <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
                       <div className="flex items-center mb-4">
                         <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center mr-3">
                           <span className="text-xl">💰</span>
                         </div>
                         <h3 className="text-lg font-semibold text-slate-900">Transaction Status</h3>
                       </div>
                       <p className="text-slate-600 text-sm mb-4">Track pending and completed transactions.</p>
                       <Link href="/transaction-status" className="w-full bg-green-500 hover:bg-green-600 text-white py-2 px-4 rounded-lg text-sm font-medium transition-colors inline-block text-center">
                         View Status
                       </Link>
                     </div>
                   </div>
                 </div>
        )}
      </main>
    </div>
  )
}
