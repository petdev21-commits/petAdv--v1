'use client'

import { useAuth } from '@/contexts/AuthContext'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

interface AdminNavbarProps {
  currentPage: string
  pageTitle: string
  pageDescription: string
  pageIcon: string
}

export default function AdminNavbar({ currentPage, pageTitle, pageDescription, pageIcon }: AdminNavbarProps) {
  const { user, signOut } = useAuth()
  const router = useRouter()
  const [dropdownOpen, setDropdownOpen] = useState(false)

  const mainNavigationItems = [
    { name: 'Dashboard', href: '/dashboard', icon: '🏠', current: currentPage === 'dashboard' },
    { name: 'Users', href: '/users', icon: '👥', current: currentPage === 'users' },
    { name: 'Value', href: '/pet-coin-value', icon: '💰', current: currentPage === 'pet-coin-value' },
    { name: 'Wallets', href: '/pet-coin-wallets', icon: '🪙', current: currentPage === 'pet-coin-wallets' },
  ]

  const centerButton = {
    name: 'Transfers',
    href: '/transfers',
    icon: '💸',
    current: currentPage === 'transfers'
  }

  return (
    <>
      {/* Top Navigation Bar */}
      <nav className="bg-white shadow-xl border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo and Brand - Clickable to Dashboard */}
            <div className="flex items-center space-x-4">
              <button 
                onClick={() => router.push('/dashboard')}
                className="flex items-center space-x-3 hover:opacity-80 transition-opacity"
              >
                <div className="w-10 h-10 bg-gradient-to-br from-indigo-600 to-purple-700 rounded-xl flex items-center justify-center shadow-lg">
                  <span className="text-white font-bold text-lg">P</span>
                </div>
                <div>
                  <h1 className="text-xl font-bold text-slate-900">Pet App</h1>
                  <p className="text-xs text-slate-500">Admin Portal</p>
                </div>
              </button>
            </div>

            {/* Current Page Info */}
            <div className="hidden lg:flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
                <span className="text-white font-bold text-lg">{pageIcon}</span>
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">{pageTitle}</h2>
                <p className="text-sm text-slate-500">{pageDescription}</p>
              </div>
            </div>

            {/* User Menu - Single Dropdown */}
            <div className="relative">
              <button
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="flex items-center space-x-2 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-lg text-sm font-medium transition-colors"
              >
                <div className="w-8 h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center">
                  <span className="text-white text-xs font-bold">
                    {user?.email?.charAt(0).toUpperCase()}
                  </span>
                </div>
                <span className="hidden sm:inline">{user?.email?.split('@')[0]}</span>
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
                    <p className="text-sm font-medium text-slate-900 truncate" title={user?.email}>
                      {user?.email}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800">
                        {user?.role}
                      </span>
                    </p>
                  </div>

                  {/* Sign Out Button */}
                  <div className="px-2 py-2">
                    <button
                      onClick={async (e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        setDropdownOpen(false)
                        try {
                          await signOut()
                        } catch (error) {
                          console.error('Sign out error:', error)
                        }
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
      </nav>

      {/* Bottom Navigation Bar - YouTube Style */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 shadow-2xl z-40">
        <div className="relative">
          {/* Center Elevated Button */}
          <div className="absolute left-1/2 transform -translate-x-1/2 -top-7 z-10">
            <button
              onClick={() => router.push(centerButton.href)}
              className={`w-14 h-14 rounded-full shadow-2xl flex items-center justify-center transition-all duration-300 transform hover:scale-110 active:scale-95 ${
                centerButton.current
                  ? 'bg-gradient-to-br from-indigo-600 to-purple-700 ring-4 ring-white'
                  : 'bg-gradient-to-br from-indigo-500 to-purple-600 ring-4 ring-white hover:from-indigo-600 hover:to-purple-700'
              }`}
            >
              <span className="text-2xl">{centerButton.icon}</span>
            </button>
            {centerButton.current && (
              <div className="absolute -bottom-2 left-1/2 transform -translate-x-1/2 w-1 h-1 bg-indigo-600 rounded-full"></div>
            )}
          </div>

          {/* Navigation Items - 2 on left, 2 on right */}
          <div className="flex items-center justify-between px-4 py-2 max-w-lg mx-auto">
            {/* Left Side - 2 items */}
            <div className="flex items-center justify-around flex-1">
              {mainNavigationItems.slice(0, 2).map((item) => (
                <button
                  key={item.name}
                  onClick={() => router.push(item.href)}
                  className={`flex flex-col items-center justify-center space-y-1 py-2 px-4 transition-all duration-200 rounded-lg ${
                    item.current
                      ? 'text-indigo-700'
                      : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-2xl">{item.icon}</span>
                  <span className={`text-[10px] font-medium ${item.current ? 'text-indigo-700' : 'text-slate-500'}`}>
                    {item.name}
                  </span>
                  {item.current && (
                    <div className="absolute bottom-0 w-8 h-0.5 bg-indigo-600 rounded-full"></div>
                  )}
                </button>
              ))}
            </div>
            
            {/* Center Spacer */}
            <div className="w-20"></div>
            
            {/* Right Side - 2 items */}
            <div className="flex items-center justify-around flex-1">
              {mainNavigationItems.slice(2, 4).map((item) => (
                <button
                  key={item.name}
                  onClick={() => router.push(item.href)}
                  className={`flex flex-col items-center justify-center space-y-1 py-2 px-4 transition-all duration-200 rounded-lg ${
                    item.current
                      ? 'text-indigo-700'
                      : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-2xl">{item.icon}</span>
                  <span className={`text-[10px] font-medium ${item.current ? 'text-indigo-700' : 'text-slate-500'}`}>
                    {item.name}
                  </span>
                  {item.current && (
                    <div className="absolute bottom-0 w-8 h-0.5 bg-indigo-600 rounded-full"></div>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
