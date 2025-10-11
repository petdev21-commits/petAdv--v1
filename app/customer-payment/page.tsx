'use client'

import { useAuth } from '@/contexts/AuthContext'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { customerSearchService, type CustomerSearchResult } from '@/lib/customerSearch'
import { customerPaymentService } from '@/lib/customerPayment'
import { petCoinWalletService } from '@/lib/petCoinWallets'
import Link from 'next/link'

export default function CustomerPaymentPage() {
  const { user, loading, signOut } = useAuth()
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<CustomerSearchResult[]>([])
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerSearchResult | null>(null)
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [isSearching, setIsSearching] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [userWallet, setUserWallet] = useState<any>(null)
  const [walletLoading, setWalletLoading] = useState(true)
  const [showSearchResults, setShowSearchResults] = useState(false)
  const [recentCustomers, setRecentCustomers] = useState<CustomerSearchResult[]>([])
  const [searchFocused, setSearchFocused] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)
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
    if (user && user.role === 'customer' && !loading) {
      // Fetch wallet first (essential)
      fetchUserWallet()
      // Delay recent customers to improve initial load
      setTimeout(() => loadRecentCustomers(), 200)
    }
  }, [user, loading])

  useEffect(() => {
    if (searchQuery.trim() && user) {
      const timeoutId = setTimeout(() => {
        searchCustomers()
      }, 300) // Debounce search

      return () => clearTimeout(timeoutId)
    } else {
      setSearchResults([])
      setShowSearchResults(false)
    }
  }, [searchQuery, user])

  const fetchUserWallet = async () => {
    if (!user) return
    
    setWalletLoading(true)
    try {
      const { wallet, error } = await petCoinWalletService.getWalletByUserId(user.id)
      if (error) {
        console.error('Error fetching user wallet:', error)
        setUserWallet({ balance: 0, user_id: user.id })
      } else if (wallet) {
        setUserWallet(wallet)
      } else {
        // Create wallet if it doesn't exist
        const { success, wallet: newWallet } = await petCoinWalletService.createWalletForUser(user.id)
        if (success && newWallet) {
          setUserWallet(newWallet)
        } else {
          setUserWallet({ balance: 0, user_id: user.id })
        }
      }
    } catch (err) {
      console.error('Unexpected error fetching user wallet:', err)
      setUserWallet({ balance: 0, user_id: user.id })
    } finally {
      setWalletLoading(false)
    }
  }

  const loadRecentCustomers = async () => {
    if (!user) return
    
    try {
      const { customers, error } = await customerSearchService.getAllCustomers(user.id)
      if (!error && customers) {
        // Get first 5 customers as "recent" (in a real app, this would be based on actual recent interactions)
        setRecentCustomers(customers.slice(0, 5))
      }
    } catch (err) {
      console.error('Error loading recent customers:', err)
    }
  }

  const searchCustomers = async () => {
    if (!user || !searchQuery.trim()) return

    setIsSearching(true)
    setShowSearchResults(true)
    try {
      const { customers, error } = await customerSearchService.searchCustomers(searchQuery, user.id)
      if (error) {
        console.error('Error searching customers:', error)
        setSearchResults([])
      } else {
        setSearchResults(customers)
      }
    } catch (err) {
      console.error('Unexpected error:', err)
      setSearchResults([])
    } finally {
      setIsSearching(false)
    }
  }

  const handleCustomerSelect = (customer: CustomerSearchResult) => {
    setSelectedCustomer(customer)
    setSearchQuery(customer.email)
    setSearchResults([])
    setShowSearchResults(false)
    setSearchFocused(false)
  }

  const handleSearchFocus = () => {
    setSearchFocused(true)
    if (!searchQuery.trim() && recentCustomers.length > 0) {
      setShowSearchResults(true)
    }
  }

  const handleSearchBlur = () => {
    // Delay hiding results to allow clicking on them
    setTimeout(() => {
      setSearchFocused(false)
      if (!selectedCustomer) {
        setShowSearchResults(false)
      }
    }, 200)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const allResults = searchQuery.trim() === '' ? recentCustomers : searchResults
    
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlightedIndex(prev => 
        prev < allResults.length - 1 ? prev + 1 : prev
      )
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlightedIndex(prev => prev > 0 ? prev - 1 : -1)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (highlightedIndex >= 0 && highlightedIndex < allResults.length) {
        handleCustomerSelect(allResults[highlightedIndex])
      }
    } else if (e.key === 'Escape') {
      setShowSearchResults(false)
      setHighlightedIndex(-1)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!selectedCustomer || !amount || !reason.trim()) {
      alert('Please fill in all fields and select a customer')
      return
    }

    const amountNum = parseFloat(amount)
    if (isNaN(amountNum) || amountNum <= 0) {
      alert('Please enter a valid amount')
      return
    }

    if (amountNum > (userWallet?.balance || 0)) {
      alert('Insufficient PET coin balance')
      return
    }

    setIsSubmitting(true)
    try {
      const { success, error } = await customerPaymentService.createPayment({
        from_user_id: user!.id,
        to_user_id: selectedCustomer.id,
        pet_coins_amount: amountNum,
        transfer_reason: reason.trim()
      })

      if (success) {
        alert('Payment request submitted successfully! It will be reviewed by admin.')
        // Reset form
        setSelectedCustomer(null)
        setSearchQuery('')
        setAmount('')
        setReason('')
        // Refresh wallet
        await fetchUserWallet()
      } else {
        alert(`Error submitting payment: ${error}`)
      }
    } catch (err) {
      console.error('Unexpected error:', err)
      alert('An unexpected error occurred')
    } finally {
      setIsSubmitting(false)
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
        <div className="max-w-2xl mx-auto space-y-6">
          {/* Header Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
            <div className="flex items-center space-x-4 mb-4">
              <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
                <span className="text-white text-xl">💸</span>
              </div>
              <div>
                <h2 className="text-2xl font-bold text-slate-900">Send PET Coins</h2>
                <p className="text-sm text-slate-600">Transfer coins to another customer</p>
              </div>
            </div>
            
            {/* Wallet Balance */}
            <div className="bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-purple-800">Your Balance</p>
                  {walletLoading ? (
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-purple-600 mt-1"></div>
                  ) : (
                    <p className="text-2xl font-bold text-purple-900 mt-1">
                      {formatCoins(userWallet?.balance || 0)} 🪙
                    </p>
                  )}
                </div>
                <span className="text-3xl">💰</span>
              </div>
            </div>
          </div>

          {/* Payment Form */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Professional Customer Search */}
              <div>
                <label htmlFor="customer-search" className="block text-sm font-medium text-slate-700 mb-2">
                  Send to Customer
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <span className="text-slate-400 text-sm">🔍</span>
                  </div>
                  <input
                    id="customer-search"
                    type="text"
                    placeholder="Search customers by email..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value)
                      setHighlightedIndex(-1)
                    }}
                    onFocus={handleSearchFocus}
                    onBlur={handleSearchBlur}
                    onKeyDown={handleKeyDown}
                    className="w-full pl-10 pr-10 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-sm text-slate-900 placeholder-slate-500 transition-all duration-200"
                  />
                  {isSearching && (
                    <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-purple-600"></div>
                    </div>
                  )}
                </div>
                
                {/* Search Instructions */}
                {searchFocused && !selectedCustomer && (
                  <div className="mt-2 text-xs text-slate-500">
                    💡 <strong>Tip:</strong> Use ↑↓ arrow keys to navigate, Enter to select, Esc to close
                  </div>
                )}
                
                {/* Professional Search Results Dropdown */}
                {showSearchResults && (searchResults.length > 0 || (searchQuery.trim() === '' && recentCustomers.length > 0)) && (
                  <div className="mt-2 bg-white border border-slate-200 rounded-xl shadow-xl max-h-64 overflow-y-auto z-10 relative">
                    {/* Recent Customers Section */}
                    {searchQuery.trim() === '' && recentCustomers.length > 0 && (
                      <div className="p-3 border-b border-slate-100">
                        <div className="flex items-center space-x-2 mb-2">
                          <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">Recent</span>
                          <div className="flex-1 h-px bg-slate-200"></div>
                        </div>
                        {recentCustomers.map((customer, index) => (
                          <button
                            key={customer.id}
                            type="button"
                            onClick={() => handleCustomerSelect(customer)}
                            className={`w-full px-3 py-2 text-left rounded-lg transition-colors ${
                              highlightedIndex === index 
                                ? 'bg-purple-50 border border-purple-200' 
                                : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center space-x-3">
                              <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                                <span className="text-white text-xs font-medium">
                                  {customer.email.charAt(0).toUpperCase()}
                                </span>
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-slate-900 truncate">{customer.email}</p>
                                <p className="text-xs text-slate-500">Customer</p>
                              </div>
                              <span className="text-xs text-slate-400">
                                {new Date(customer.created_at).toLocaleDateString()}
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Search Results Section */}
                    {searchQuery.trim() !== '' && searchResults.length > 0 && (
                      <div className="p-3">
                        <div className="flex items-center space-x-2 mb-2">
                          <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">Search Results</span>
                          <div className="flex-1 h-px bg-slate-200"></div>
                        </div>
                        {searchResults.map((customer, index) => (
                          <button
                            key={customer.id}
                            type="button"
                            onClick={() => handleCustomerSelect(customer)}
                            className={`w-full px-3 py-2 text-left rounded-lg transition-colors ${
                              highlightedIndex === (recentCustomers.length + index)
                                ? 'bg-purple-50 border border-purple-200' 
                                : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-center space-x-3">
                              <div className="w-8 h-8 bg-gradient-to-br from-green-500 to-blue-600 rounded-full flex items-center justify-center">
                                <span className="text-white text-xs font-medium">
                                  {customer.email.charAt(0).toUpperCase()}
                                </span>
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-slate-900 truncate">{customer.email}</p>
                                <p className="text-xs text-slate-500">Customer</p>
                              </div>
                              <span className="text-xs text-slate-400">
                                {new Date(customer.created_at).toLocaleDateString()}
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* No Results */}
                    {searchQuery.trim() !== '' && searchResults.length === 0 && !isSearching && (
                      <div className="p-4 text-center">
                        <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-2">
                          <span className="text-slate-400 text-lg">👤</span>
                        </div>
                        <p className="text-sm text-slate-500">No customers found</p>
                        <p className="text-xs text-slate-400">Try a different search term</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Selected Customer Card */}
                {selectedCustomer && (
                  <div className="mt-3 p-4 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-xl">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-emerald-600 rounded-full flex items-center justify-center">
                          <span className="text-white text-sm font-medium">
                            {selectedCustomer.email.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div>
                          <p className="font-medium text-green-900">{selectedCustomer.email}</p>
                          <p className="text-sm text-green-700">Selected Customer</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCustomer(null)
                          setSearchQuery('')
                        }}
                        className="text-green-600 hover:text-green-800 p-1 rounded-full hover:bg-green-100 transition-colors"
                      >
                        <span className="text-lg">✕</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Amount */}
              <div>
                <label htmlFor="amount" className="block text-sm font-medium text-slate-700 mb-2">
                  Amount (PET Coins)
                </label>
                <input
                  id="amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={userWallet?.balance || 0}
                  placeholder="Enter amount..."
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-sm text-slate-900 placeholder-slate-500"
                  required
                />
                <p className="text-xs text-slate-500 mt-1">
                  Available: {formatCoins(userWallet?.balance || 0)} 🪙
                </p>
              </div>

              {/* Reason */}
              <div>
                <label htmlFor="reason" className="block text-sm font-medium text-slate-700 mb-2">
                  Reason for Transfer
                </label>
                <textarea
                  id="reason"
                  placeholder="Enter reason for transfer..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 text-sm text-slate-900 placeholder-slate-500 resize-none"
                  required
                />
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSubmitting || !selectedCustomer || !amount || !reason.trim()}
                className="w-full bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-600 hover:to-indigo-700 disabled:from-slate-400 disabled:to-slate-500 text-white py-3 px-6 rounded-xl font-medium transition-all duration-200 shadow-lg hover:shadow-xl disabled:shadow-none disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <div className="flex items-center justify-center">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
                    Submitting Payment...
                  </div>
                ) : (
                  'Submit Payment Request'
                )}
              </button>
            </form>
          </div>

          {/* Info Card */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-start space-x-3">
              <span className="text-blue-600 text-lg">ℹ️</span>
              <div>
                <h3 className="font-medium text-blue-900">Payment Process</h3>
                <p className="text-sm text-blue-700 mt-1">
                  Your payment will be reviewed by an admin before completion. 
                  You'll be notified once it's approved or rejected.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
