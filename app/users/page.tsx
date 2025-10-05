'use client'

import { useAuth } from '@/contexts/AuthContext'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { userManagementService, type NewUser } from '@/lib/userManagement'

export default function UsersPage() {
  const { user, loading, signOut } = useAuth()
  const router = useRouter()
  const [users, setUsers] = useState<any[]>([])
  const [usersLoading, setUsersLoading] = useState(false)
  const [showAddForm, setShowAddForm] = useState(false)
  const [newUser, setNewUser] = useState<NewUser>({
    email: '',
    password: '',
    role: 'customer'
  })
  const [isCreating, setIsCreating] = useState(false)

  useEffect(() => {
    if (!loading && !user) {
      router.push('/signin')
    }
  }, [user, loading, router])

  useEffect(() => {
    if (user && user.role === 'admin') {
      fetchUsers()
    }
  }, [user])

  const fetchUsers = async () => {
    setUsersLoading(true)
    try {
      const { users, error } = await userManagementService.getAllUsers()
      
      if (error) {
        console.error('Error fetching users:', error)
        alert(`Error loading users: ${error}`)
        setUsers([])
      } else {
        setUsers(users || [])
      }
    } catch (err) {
      console.error('Unexpected error:', err)
      alert('An unexpected error occurred while loading users')
      setUsers([])
    } finally {
      setUsersLoading(false)
    }
  }

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsCreating(true)
    
    try {
      const result = await userManagementService.createUser(newUser)
      if (result.success) {
        alert('User created successfully!')
        setNewUser({ email: '', password: '', role: 'customer' })
        setShowAddForm(false)
        await fetchUsers()
      } else {
        alert(`Error creating user: ${result.error}`)
      }
    } catch (err) {
      console.error('Error creating user:', err)
      alert('An unexpected error occurred')
    } finally {
      setIsCreating(false)
    }
  }

  const handleDeleteUser = async (userId: string, userEmail: string) => {
    if (!confirm(`Are you sure you want to delete user ${userEmail}?`)) {
      return
    }

    try {
      const result = await userManagementService.deleteUser(userId)
      if (result.success) {
        alert('User deleted successfully!')
        await fetchUsers()
      } else {
        alert(`Error deleting user: ${result.error}`)
      }
    } catch (err) {
      console.error('Error deleting user:', err)
      alert('An unexpected error occurred')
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
                <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl flex items-center justify-center shadow-lg">
                  <span className="text-white font-bold text-lg">👥</span>
                </div>
                <div>
                  <h1 className="text-xl font-bold text-slate-900">User Management</h1>
                  <p className="text-sm text-slate-500">Add and manage users</p>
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
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
                <div className="text-center">
                  <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center mx-auto mb-2">
                    <span className="text-lg">👥</span>
                  </div>
                  <p className="text-xs font-medium text-slate-600 mb-1">Total</p>
                  <p className="text-xl font-bold text-slate-900">{users.length}</p>
                </div>
              </div>
              
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
                <div className="text-center">
                  <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center mx-auto mb-2">
                    <span className="text-lg">👤</span>
                  </div>
                  <p className="text-xs font-medium text-slate-600 mb-1">Customers</p>
                  <p className="text-xl font-bold text-slate-900">
                    {users.filter(u => u.role === 'customer').length}
                  </p>
                </div>
              </div>
              
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
                <div className="text-center">
                  <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center mx-auto mb-2">
                    <span className="text-lg">🤝</span>
                  </div>
                  <p className="text-xs font-medium text-slate-600 mb-1">Partners</p>
                  <p className="text-xl font-bold text-slate-900">
                    {users.filter(u => ['franchise', 'sub-franchise', 'channel_partner'].includes(u.role)).length}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Add User Section - Mobile First */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 mb-6">
            <div className="mb-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Add New User</h2>
                  <p className="text-xs text-slate-600">Create a user account with any role</p>
                </div>
                <button
                  onClick={() => setShowAddForm(!showAddForm)}
                  className="bg-indigo-500 hover:bg-indigo-600 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                >
                  {showAddForm ? 'Cancel' : 'Add'}
                </button>
              </div>
            </div>

            {showAddForm && (
              <form onSubmit={handleCreateUser} className="space-y-4">
                {/* Mobile Form Layout */}
                <div className="space-y-4">
                  <div>
                    <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-2">
                      Email Address
                    </label>
                    <input
                      type="email"
                      id="email"
                      required
                      value={newUser.email}
                      onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                      className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-base"
                      placeholder="user@example.com"
                    />
                  </div>
                  
                  <div>
                    <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-2">
                      Password
                    </label>
                    <input
                      type="password"
                      id="password"
                      required
                      value={newUser.password}
                      onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                      className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-base"
                      placeholder="Enter password"
                    />
                  </div>
                  
                  <div>
                    <label htmlFor="role" className="block text-sm font-medium text-slate-700 mb-2">
                      Role
                    </label>
                           <select
                             id="role"
                             value={newUser.role}
                             onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                             className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-base"
                           >
                             <option value="customer">Customer</option>
                             <option value="admin">Admin</option>
                           </select>
                  </div>
                </div>

                {/* Mobile Action Buttons */}
                <div className="flex space-x-3 pt-2">
                  <button
                    type="submit"
                    disabled={isCreating}
                    className="flex-1 bg-green-500 hover:bg-green-600 disabled:bg-green-300 text-white py-3 px-4 rounded-lg font-medium transition-colors flex items-center justify-center"
                  >
                    {isCreating ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        Creating...
                      </>
                    ) : (
                      <>
                        <span className="mr-2">✓</span>
                        Create User
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="flex-1 bg-slate-500 hover:bg-slate-600 text-white py-3 px-4 rounded-lg font-medium transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Users List - Mobile First */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">All Users</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    {users.length} user{users.length !== 1 ? 's' : ''} in the system
                  </p>
                </div>
                <button
                  onClick={fetchUsers}
                  className="bg-indigo-500 hover:bg-indigo-600 text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors flex items-center space-x-1"
                >
                  <span>🔄</span>
                  <span className="hidden sm:inline">Refresh</span>
                </button>
              </div>
            </div>
            
            <div className="p-4">
              {usersLoading ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600"></div>
                  <p className="ml-3 text-slate-600 text-sm">Loading users...</p>
                </div>
              ) : users.length === 0 ? (
                <div className="text-center py-8">
                  <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-3">
                    <span className="text-2xl">👥</span>
                  </div>
                  <p className="text-slate-500 font-medium">No users found</p>
                  <p className="text-xs text-slate-400 mt-1">Add your first user above</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {users.map((user) => (
                    <div key={user.id} className="bg-slate-50 border border-slate-200 rounded-xl p-4 hover:shadow-md transition-shadow">
                      {/* Mobile User Card Layout */}
                      <div className="flex items-center space-x-3">
                        {/* Avatar */}
                        <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center shadow-sm flex-shrink-0">
                          <span className="text-white font-bold text-sm">
                            {user.email.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        
                        {/* User Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between mb-1">
                            <h4 className="font-semibold text-slate-900 text-sm truncate">{user.email}</h4>
                            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ml-2 flex-shrink-0 ${
                              user.role === 'customer' ? 'bg-blue-100 text-blue-800' :
                              user.role === 'franchise' ? 'bg-green-100 text-green-800' :
                              user.role === 'sub-franchise' ? 'bg-purple-100 text-purple-800' :
                              user.role === 'channel_partner' ? 'bg-orange-100 text-orange-800' :
                              user.role === 'admin' ? 'bg-red-100 text-red-800' :
                              'bg-slate-100 text-slate-800'
                            }`}>
                              {user.role === 'channel_partner' ? 'Channel' : 
                               user.role === 'sub-franchise' ? 'Sub-Franchise' :
                               user.role.charAt(0).toUpperCase() + user.role.slice(1)}
                            </span>
                          </div>
                          
                          <div className="flex items-center justify-between">
                            <p className="text-xs text-slate-500">
                              Joined {new Date(user.created_at).toLocaleDateString()}
                            </p>
                            <button
                              onClick={() => handleDeleteUser(user.id, user.email)}
                              className="text-red-500 hover:text-red-700 text-xs font-medium transition-colors bg-red-50 hover:bg-red-100 px-2 py-1 rounded"
                            >
                              Delete
                            </button>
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
