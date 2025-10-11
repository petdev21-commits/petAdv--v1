'use client'

import { useAuth } from '@/contexts/AuthContext'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState, useCallback, Suspense } from 'react'
import { searchService, type SearchResult } from '@/lib/search'
import AdminNavbar from '@/components/AdminNavbar'

function SearchPageContent() {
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
      setSearchLoading(true)
      try {
        const { users, error } = await searchService.searchUsers(query)
        if (error) {
          console.error('Search error:', error)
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
  }, [searchParams]) // Remove handleSearch from dependencies to prevent infinite loop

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
    setSearchLoading(true)
    setSearchQuery('') // Clear search query when filtering by role
    
    try {
      const { users, error } = await searchService.searchByRole(role)
      if (error) {
        console.error('Role filter error:', error)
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
      <AdminNavbar 
        currentPage="search"
        pageTitle="User Search"
        pageDescription="Search and manage users"
        pageIcon="🔍"
      />

      <main className="px-4 py-6 pb-20">
        <div className="max-w-4xl mx-auto relative">
          {/* Search Interface */}
          <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-6 mb-8 relative">
            <div className="mb-6">
              <div className="flex items-center space-x-3 mb-3">
                <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
                  <span className="text-white text-lg">🔍</span>
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">User Search</h2>
                  <p className="text-slate-600">Find and manage users across all roles</p>
                </div>
              </div>
            </div>

            {/* Role Filter Buttons - 2x2 Grid */}
            <div className="mb-4">
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => handleRoleFilter('customer')}
                  className="flex items-center space-x-2 px-3 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg transition-colors border border-blue-200 hover:border-blue-300 text-sm font-medium"
                >
                  <span className="text-base">👤</span>
                  <span>Customers</span>
                </button>
                
                <button
                  onClick={() => handleRoleFilter('franchise')}
                  className="flex items-center space-x-2 px-3 py-2 bg-green-50 hover:bg-green-100 text-green-700 rounded-lg transition-colors border border-green-200 hover:border-green-300 text-sm font-medium"
                >
                  <span className="text-base">🏢</span>
                  <span>Franchise</span>
                </button>
                
                <button
                  onClick={() => handleRoleFilter('sub-franchise')}
                  className="flex items-center space-x-2 px-3 py-2 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-lg transition-colors border border-purple-200 hover:border-purple-300 text-sm font-medium"
                >
                  <span className="text-base">🏪</span>
                  <span>Sub-Franchise</span>
                </button>
                
                <button
                  onClick={() => handleRoleFilter('channel_partner')}
                  className="flex items-center space-x-2 px-3 py-2 bg-orange-50 hover:bg-orange-100 text-orange-700 rounded-lg transition-colors border border-orange-200 hover:border-orange-300 text-sm font-medium"
                >
                  <span className="text-base">🤝</span>
                  <span>Channel Partners</span>
                </button>
              </div>
            </div>

            {/* Search Bar */}
            <div className="mb-6">
              <div className="relative suggestions-container max-w-full">
                <input
                  type="text"
                  placeholder="Search by email or role..."
                  value={searchQuery}
                  onChange={(e) => handleSearch(e.target.value)}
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
                <div className="absolute z-[9999] w-full mt-2 bg-white border border-slate-200 rounded-xl shadow-2xl max-h-80 overflow-y-auto overflow-x-hidden left-0 right-0 min-w-0">
                  {suggestions.map((suggestion, index) => (
                    <div
                      key={suggestion.id}
                      onClick={() => handleSuggestionSelect(suggestion)}
                      className={`px-5 py-4 cursor-pointer border-b border-slate-100 last:border-b-0 hover:bg-indigo-50 transition-all duration-200 ${
                        index === selectedSuggestionIndex ? 'bg-indigo-100 border-l-4 border-l-indigo-500' : ''
                      }`}
                    >
                      <div className="flex items-center space-x-3 w-full min-w-0">
                        {/* Avatar */}
                        <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center flex-shrink-0 shadow-sm">
                          <span className="text-white text-sm font-bold">
                            {suggestion.email.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        
                        {/* Content - Main container with proper overflow handling */}
                        <div className="flex-1 min-w-0 overflow-hidden">
                          <p className="text-sm font-semibold text-slate-900 truncate mb-1" title={suggestion.email}>
                            {suggestion.email}
                          </p>
                          <p className="text-xs text-slate-600 capitalize truncate">
                            {suggestion.role === 'channel_partner' ? 'Channel Partner' : 
                             suggestion.role === 'sub-franchise' ? 'Sub-Franchise Partner' :
                             suggestion.role.charAt(0).toUpperCase() + suggestion.role.slice(1)}
                          </p>
                        </div>
                        
                        {/* Role Badge - Compact styling */}
                        <div className="flex-shrink-0">
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${
                            suggestion.role === 'customer' ? 'bg-blue-100 text-blue-800' :
                            suggestion.role === 'franchise' ? 'bg-green-100 text-green-800' :
                            suggestion.role === 'sub-franchise' ? 'bg-purple-100 text-purple-800' :
                            suggestion.role === 'channel_partner' ? 'bg-orange-100 text-orange-800' :
                            'bg-slate-100 text-slate-800'
                          }`}>
                            {suggestion.role === 'channel_partner' ? 'Channel' : 
                             suggestion.role === 'sub-franchise' ? 'Sub-Franchise' :
                             suggestion.role.charAt(0).toUpperCase() + suggestion.role.slice(1)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              
            </div>
          </div>

          {/* Search Results */}
          {showSearchResults && (
            <div className="bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
              {/* Results Header */}
              <div className="px-6 py-4 border-b border-slate-200 bg-gradient-to-r from-slate-50 to-slate-100">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-indigo-500 rounded-lg flex items-center justify-center">
                      <span className="text-white text-sm">📊</span>
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-slate-900">Search Results</h3>
                      <p className="text-sm text-slate-600">
                        {searchResults.length} user{searchResults.length !== 1 ? 's' : ''} found
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setSearchQuery('')
                      setSearchResults([])
                      setShowSearchResults(false)
                    }}
                    className="px-4 py-2 text-sm text-slate-600 hover:text-slate-800 hover:bg-white rounded-lg transition-colors border border-slate-300 hover:border-slate-400"
                  >
                    Clear Results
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
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {searchResults.map((result) => (
                      <div key={result.id} className="bg-white border border-slate-200 rounded-xl p-6 hover:shadow-lg transition-all duration-200 hover:border-indigo-300">
                        <div className="flex items-start space-x-4">
                          {/* Avatar */}
                          <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg flex-shrink-0">
                            <span className="text-white font-bold text-lg">
                              {result.email.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          
                          {/* Content */}
                          <div className="flex-1 min-w-0">
                            {/* Email and Role */}
                            <div className="flex items-start justify-between mb-3">
                              <div className="flex-1 min-w-0">
                                <h4 className="font-bold text-slate-900 text-base truncate">{result.email}</h4>
                                <p className="text-sm text-slate-600 mt-1">
                                  {result.role === 'channel_partner' ? 'Channel Partner' : 
                                   result.role === 'sub-franchise' ? 'Sub-Franchise Partner' :
                                   result.role.charAt(0).toUpperCase() + result.role.slice(1)}
                                </p>
                              </div>
                              <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ml-3 flex-shrink-0 ${
                                result.role === 'customer' ? 'bg-blue-100 text-blue-800 border border-blue-200' :
                                result.role === 'franchise' ? 'bg-green-100 text-green-800 border border-green-200' :
                                result.role === 'sub-franchise' ? 'bg-purple-100 text-purple-800 border border-purple-200' :
                                result.role === 'channel_partner' ? 'bg-orange-100 text-orange-800 border border-orange-200' :
                                'bg-slate-100 text-slate-800 border border-slate-200'
                              }`}>
                                {result.role === 'channel_partner' ? 'Channel' : 
                                 result.role === 'sub-franchise' ? 'Sub-Franchise' :
                                 result.role.charAt(0).toUpperCase() + result.role.slice(1)}
                              </span>
                            </div>
                            
                            {/* Join Date */}
                            <div className="flex items-center text-sm text-slate-500 mb-4">
                              <span className="w-2 h-2 bg-slate-400 rounded-full mr-2"></span>
                              Member since {new Date(result.created_at).toLocaleDateString('en-US', { 
                                year: 'numeric', 
                                month: 'long', 
                                day: 'numeric' 
                              })}
                            </div>
                            
                            {/* Action Button */}
                            <button className="w-full bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-medium py-2 px-4 rounded-lg transition-all duration-200 shadow-sm hover:shadow-md">
                              View User Details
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

export default function SearchPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-indigo-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    }>
      <SearchPageContent />
    </Suspense>
  )
}
