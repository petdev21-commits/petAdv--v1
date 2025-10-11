'use client'

import { useAuth } from '@/contexts/AuthContext'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState, useCallback } from 'react'
import { searchService, type SearchResult } from '@/lib/search'

export default function SearchPage() {
  const { user, loading, signOut } = useAuth()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [searchLoading, setSearchLoading] = useState(false)
  const [showSearchResults, setShowSearchResults] = useState(false)
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(null)
  const [suggestions, setSuggestions] = useState<SearchResult[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [selectedSuggestionIndex, setSelectedSuggestionIndex] = useState(-1)
  const [suggestionTimeout, setSuggestionTimeout] = useState<NodeJS.Timeout | null>(null)

  useEffect(() => {
    if (!loading && !user) {
      router.push('/signin')
    }
  }, [user, loading, router])

  const fetchSuggestions = useCallback(async (query: string) => {
    if (!query.trim() || query.length < 2) {
      setSuggestions([])
      setShowSuggestions(false)
      return
    }

    try {
      const { users, error } = await searchService.searchUsers(query)
      if (!error && users) {
        setSuggestions(users.slice(0, 5)) // Limit to 5 suggestions
        setShowSuggestions(true)
        setSelectedSuggestionIndex(-1)
      }
    } catch (err) {
      console.error('Suggestion error:', err)
      setSuggestions([])
    }
  }, [])

  const handleSearch = useCallback(async (query: string) => {
    console.log('Search query:', query) // Debug log
    setSearchQuery(query)
    
    // Clear previous timeout
    if (searchTimeout) {
      clearTimeout(searchTimeout)
    }
    
    // Clear results immediately when query is empty
    if (!query.trim()) {
      setSearchResults([])
      setShowSearchResults(false)
      setSuggestions([])
      setShowSuggestions(false)
      return
    }

    // Fetch suggestions while typing
    if (suggestionTimeout) {
      clearTimeout(suggestionTimeout)
    }
    
    const suggestionTimeoutId = setTimeout(() => {
      fetchSuggestions(query)
    }, 200)
    setSuggestionTimeout(suggestionTimeoutId)

    // Debounce search by 300ms
    const timeout = setTimeout(async () => {
      console.log('Executing search for:', query) // Debug log
      setSearchLoading(true)
      try {
        const { users, error } = await searchService.searchUsers(query)
        console.log('Search results:', { users, error }) // Debug log
        if (error) {
          console.error('Search error:', error)
          alert(`Search error: ${error}`)
          setSearchResults([])
        } else {
          setSearchResults(users)
          setShowSearchResults(true)
        }
      } catch (err) {
        console.error('Search error:', err)
        setSearchResults([])
      } finally {
        setSearchLoading(false)
      }
    }, 300)

    setSearchTimeout(timeout)
  }, [searchTimeout, suggestionTimeout, fetchSuggestions])

  // Handle URL query parameter from quick search
  useEffect(() => {
    const queryParam = searchParams.get('q')
    if (queryParam && queryParam.trim()) {
      setSearchQuery(queryParam)
      // Automatically trigger search for the query
      handleSearch(queryParam)
    }
  }, [searchParams, handleSearch])

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (searchTimeout) {
        clearTimeout(searchTimeout)
      }
      if (suggestionTimeout) {
        clearTimeout(suggestionTimeout)
      }
    }
  }, [searchTimeout, suggestionTimeout])

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement
      if (showSuggestions && !target.closest('.suggestions-container')) {
        setShowSuggestions(false)
        setSelectedSuggestionIndex(-1)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [showSuggestions])

  const handleSuggestionSelect = (suggestion: SearchResult) => {
    setSearchQuery(suggestion.email)
    setShowSuggestions(false)
    setSelectedSuggestionIndex(-1)
    // Navigate to search results for this specific user
    router.push(`/search?q=${encodeURIComponent(suggestion.email)}`)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showSuggestions || suggestions.length === 0) return

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setSelectedSuggestionIndex(prev => 
          prev < suggestions.length - 1 ? prev + 1 : 0
        )
        break
      case 'ArrowUp':
        e.preventDefault()
        setSelectedSuggestionIndex(prev => 
          prev > 0 ? prev - 1 : suggestions.length - 1
        )
        break
      case 'Enter':
        e.preventDefault()
        if (selectedSuggestionIndex >= 0 && selectedSuggestionIndex < suggestions.length) {
          handleSuggestionSelect(suggestions[selectedSuggestionIndex])
        }
        break
      case 'Escape':
        setShowSuggestions(false)
        setSelectedSuggestionIndex(-1)
        break
    }
  }

  const handleRoleFilter = async (role: string) => {
    console.log('Role filter clicked:', role) // Debug log
    setSearchLoading(true)
    setSearchQuery('') // Clear search query when filtering by role
    
    try {
      const { users, error } = await searchService.searchByRole(role)
      console.log('Role filter results:', { users, error }) // Debug log
      if (error) {
        console.error('Role filter error:', error)
        alert(`Filter error: ${error}`)
        setSearchResults([])
      } else {
        setSearchResults(users)
        setShowSearchResults(true)
      }
    } catch (err) {
      console.error('Role filter error:', err)
      setSearchResults([])
    } finally {
      setSearchLoading(false)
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
                <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
                  <span className="text-white font-bold text-lg">🔍</span>
                </div>
                <div>
                  <h1 className="text-xl font-bold text-slate-900">User Search</h1>
                  <p className="text-sm text-slate-500">Search and manage users</p>
                </div>
              </div>
            </div>
            <button
              onClick={signOut}
              className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors shadow-sm"
            >
              Sign Out
            </button>
          </div>
        </div>
      </nav>

      <main className="px-4 py-6">
        <div className="max-w-4xl mx-auto">
          {/* Search Interface - Mobile First */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 mb-6">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-slate-900 mb-2">Search Users</h2>
              <p className="text-sm text-slate-600">Search for customers, franchise partners, sub-franchise partners, and channel partners</p>
            </div>

            {/* Search Bar - Mobile First */}
            <div className="mb-6">
              <div className="relative suggestions-container">
                <input
                  type="text"
                  placeholder="Search by email or role..."
                  value={searchQuery}
                  onChange={(e) => {
                    console.log('Input changed:', e.target.value) // Debug log
                    handleSearch(e.target.value)
                  }}
                  onKeyDown={handleKeyDown}
                  onFocus={() => {
                    if (suggestions.length > 0) {
                      setShowSuggestions(true)
                    }
                  }}
                  onBlur={() => {
                    // Delay hiding suggestions to allow clicking
                    setTimeout(() => setShowSuggestions(false), 200)
                  }}
                  className="w-full px-4 py-3 pl-10 pr-4 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm text-slate-900 placeholder-slate-500 shadow-sm"
                />
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <span className="text-slate-400 text-lg">🔍</span>
                </div>
                {searchLoading && (
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-indigo-600"></div>
                  </div>
                )}
              </div>
              
              {/* Suggestions Dropdown */}
              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                  {suggestions.map((suggestion, index) => (
                    <div
                      key={suggestion.id}
                      onClick={() => handleSuggestionSelect(suggestion)}
                      className={`px-4 py-3 cursor-pointer border-b border-slate-100 last:border-b-0 hover:bg-slate-50 transition-colors ${
                        index === selectedSuggestionIndex ? 'bg-indigo-50 border-indigo-200' : ''
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center flex-shrink-0">
                          <span className="text-white text-xs font-bold">
                            {suggestion.email.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">
                            {suggestion.email}
                          </p>
                          <p className="text-xs text-slate-500 capitalize">
                            {suggestion.role}
                          </p>
                        </div>
                        <div className="flex-shrink-0">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800">
                            {suggestion.role}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              
              {/* Quick Search Indicator */}
              {searchParams.get('q') && (
                <div className="mt-2 flex items-center space-x-2 text-xs text-blue-600">
                  <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
                  <span>Search from Quick Search: "{searchParams.get('q')}"</span>
                </div>
              )}
              
              {/* Debug info - Mobile */}
              <div className="mt-2 text-xs text-slate-500">
                Debug: Query="{searchQuery}", Loading={searchLoading.toString()}, Results={searchResults.length}
              </div>
              {/* Test buttons - Mobile */}
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  onClick={() => handleSearch('customer')}
                  className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs hover:bg-blue-200"
                >
                  Test: Search "customer"
                </button>
                <button
                  onClick={() => handleRoleFilter('customer')}
                  className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs hover:bg-green-200"
                >
                  Test: Filter "customer"
                </button>
              </div>
            </div>

            {/* Role Filter Buttons - Mobile First */}
            <div className="mb-6">
              <p className="text-sm font-medium text-slate-700 mb-3">Filter by Role:</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleRoleFilter('customer')}
                  className="px-3 py-3 text-sm bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors border border-blue-200 shadow-sm"
                >
                  <div className="flex items-center justify-center space-x-2">
                    <span className="text-base">👤</span>
                    <span className="font-medium text-xs">Customers</span>
                  </div>
                </button>
                <button
                  onClick={() => handleRoleFilter('franchise')}
                  className="px-3 py-3 text-sm bg-green-50 text-green-700 rounded-lg hover:bg-green-100 transition-colors border border-green-200 shadow-sm"
                >
                  <div className="flex items-center justify-center space-x-2">
                    <span className="text-base">🏢</span>
                    <span className="font-medium text-xs">Franchise</span>
                  </div>
                </button>
                <button
                  onClick={() => handleRoleFilter('sub-franchise')}
                  className="px-3 py-3 text-sm bg-purple-50 text-purple-700 rounded-lg hover:bg-purple-100 transition-colors border border-purple-200 shadow-sm"
                >
                  <div className="flex items-center justify-center space-x-2">
                    <span className="text-base">🏪</span>
                    <span className="font-medium text-xs">Sub-Franchise</span>
                  </div>
                </button>
                <button
                  onClick={() => handleRoleFilter('channel_partner')}
                  className="px-3 py-3 text-sm bg-orange-50 text-orange-700 rounded-lg hover:bg-orange-100 transition-colors border border-orange-200 shadow-sm"
                >
                  <div className="flex items-center justify-center space-x-2">
                    <span className="text-base">🤝</span>
                    <span className="font-medium text-xs">Channel Partners</span>
                  </div>
                </button>
              </div>
            </div>
          </div>

          {/* Search Results - Mobile First */}
          {showSearchResults && (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              {/* Mobile Header */}
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900">Search Results</h3>
                    <p className="text-xs text-slate-500 mt-1">
                      {searchResults.length} result{searchResults.length !== 1 ? 's' : ''} found
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setSearchQuery('')
                      setSearchResults([])
                      setShowSearchResults(false)
                    }}
                    className="text-sm text-slate-500 hover:text-slate-700 transition-colors px-2 py-1 rounded"
                  >
                    Clear
                  </button>
                </div>
              </div>
              
              <div className="p-4">
                {searchResults.length === 0 ? (
                  <div className="text-center py-8">
                    <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-3">
                      <span className="text-2xl">🔍</span>
                    </div>
                    <p className="text-slate-500 font-medium">No users found</p>
                    <p className="text-xs text-slate-400 mt-1">Try a different search term</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {searchResults.map((result) => (
                      <div key={result.id} className="bg-slate-50 border border-slate-200 rounded-xl p-4 hover:shadow-md transition-shadow">
                        {/* Mobile Card Layout */}
                        <div className="flex items-start space-x-3">
                          {/* Avatar */}
                          <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center shadow-sm flex-shrink-0">
                            <span className="text-white font-bold text-sm">
                              {result.email.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          
                          {/* Content */}
                          <div className="flex-1 min-w-0">
                            {/* Email and Role */}
                            <div className="flex items-start justify-between mb-2">
                              <div className="flex-1 min-w-0">
                                <h4 className="font-semibold text-slate-900 text-sm truncate">{result.email}</h4>
                              </div>
                              <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ml-2 flex-shrink-0 ${
                                result.role === 'customer' ? 'bg-blue-100 text-blue-800' :
                                result.role === 'franchise' ? 'bg-green-100 text-green-800' :
                                result.role === 'sub-franchise' ? 'bg-purple-100 text-purple-800' :
                                result.role === 'channel_partner' ? 'bg-orange-100 text-orange-800' :
                                'bg-slate-100 text-slate-800'
                              }`}>
                                {result.role === 'channel_partner' ? 'Channel' : 
                                 result.role === 'sub-franchise' ? 'Sub-Franchise' :
                                 result.role.charAt(0).toUpperCase() + result.role.slice(1)}
                              </span>
                            </div>
                            
                            {/* Join Date */}
                            <div className="flex items-center text-xs text-slate-500 mb-3">
                              <span className="w-1 h-1 bg-slate-400 rounded-full mr-2"></span>
                              Joined {new Date(result.created_at).toLocaleDateString()}
                            </div>
                            
                            {/* Action Button */}
                            <button className="text-xs text-indigo-600 hover:text-indigo-700 font-medium transition-colors bg-indigo-50 hover:bg-indigo-100 px-3 py-1 rounded-lg">
                              View Details →
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
