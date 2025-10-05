'use client'

import { useAuth } from '@/contexts/AuthContext'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useRef } from 'react'
import { petCoinWalletService } from '@/lib/petCoinWallets'
import { customerPaymentService } from '@/lib/customerPayment'
import { customerSearchService } from '@/lib/customerSearch'
import Link from 'next/link'
import QRCode from 'qrcode'
import QrScanner from 'qr-scanner'

export default function QRPaymentPage() {
  const { user, loading, signOut } = useAuth()
  const router = useRouter()
  const [userWallet, setUserWallet] = useState<any>(null)
  const [walletLoading, setWalletLoading] = useState(true)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<'scan' | 'show'>('scan')
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string>('')
  const [scannedData, setScannedData] = useState<string>('')
  const [scannedCustomer, setScannedCustomer] = useState<any>(null)
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isScanning, setIsScanning] = useState(false)
  const [scanningError, setScanningError] = useState<string>('')
  const [isInitializing, setIsInitializing] = useState(false)
  const [uploadedImagePreview, setUploadedImagePreview] = useState<string>('')
  const [cameraPermissionGranted, setCameraPermissionGranted] = useState<boolean | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const qrScannerRef = useRef<QrScanner | null>(null)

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
      fetchUserWallet()
      generateQRCode()
      checkCameraPermission()
    }
  }, [user, loading])

  const checkCameraPermission = async () => {
    try {
      const result = await navigator.permissions.query({ name: 'camera' as PermissionName })
      setCameraPermissionGranted(result.state === 'granted')
    } catch (error) {
      console.log('Permission API not supported')
      setCameraPermissionGranted(null)
    }
  }

  // Cleanup QR scanner on unmount
  useEffect(() => {
    return () => {
      if (qrScannerRef.current) {
        qrScannerRef.current.stop()
        qrScannerRef.current.destroy()
        qrScannerRef.current = null
      }
    }
  }, [])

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

  const generateQRCode = async () => {
    if (!user) return
    
    try {
      // Create QR data with user ID and email for easy identification
      const qrData = JSON.stringify({
        type: 'pet_payment',
        userId: user.id,
        email: user.email,
        timestamp: Date.now()
      })
      
      const dataUrl = await QRCode.toDataURL(qrData, {
        width: 300,
        margin: 2,
        color: {
          dark: '#1e293b',
          light: '#ffffff'
        }
      })
      setQrCodeDataUrl(dataUrl)
    } catch (error) {
      console.error('Error generating QR code:', error)
    }
  }

  const startScanning = async () => {
    try {
      console.log('Starting QR scanner...')
      setIsInitializing(true)
      setScanningError('')
      setIsScanning(true)
      
      // Wait for video element to be available
      let attempts = 0
      while (!videoRef.current && attempts < 20) {
        await new Promise(resolve => setTimeout(resolve, 100))
        attempts++
      }
      
      if (!videoRef.current) {
        throw new Error('Video element not available. Please refresh the page and try again.')
      }
      
      // Check if QrScanner is available
      if (typeof QrScanner === 'undefined') {
        throw new Error('QR Scanner library not loaded. Please refresh the page.')
      }
      
      // Stop any existing scanner
      if (qrScannerRef.current) {
        qrScannerRef.current.stop()
        qrScannerRef.current.destroy()
        qrScannerRef.current = null
      }
      
      // Try to get camera permissions first
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { 
            facingMode: 'environment',
            width: { ideal: 1280 },
            height: { ideal: 720 }
          } 
        })
        
        // Stop the test stream
        stream.getTracks().forEach(track => track.stop())
      } catch (permError) {
        console.log('Camera permission test failed:', permError)
        throw new Error('Camera access denied. Please allow camera access and try again.')
      }
      
      // Create new scanner instance with better error handling
      qrScannerRef.current = new QrScanner(
        videoRef.current,
        (result) => {
          console.log('QR Code detected:', result.data)
          setScannedData(result.data)
          handleScannedData(result.data)
          stopScanning()
        },
        {
          highlightScanRegion: true,
          highlightCodeOutline: true,
          preferredCamera: 'environment',
          maxScansPerSecond: 5,
          onDecodeError: (error) => {
            // Don't show decode errors, they're normal during scanning
            console.log('QR decode attempt:', error)
          }
        }
      )
      
      // Start the scanner with timeout
      const startPromise = qrScannerRef.current.start()
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Camera startup timeout')), 10000)
      )
      
      await Promise.race([startPromise, timeoutPromise])
      console.log('QR scanner started successfully')
      setIsInitializing(false)
      
    } catch (error) {
      console.error('Error starting QR scanner:', error)
      setIsScanning(false)
      setIsInitializing(false)
      
      let errorMessage = 'Camera access failed. '
      
      if (error instanceof Error) {
        if (error.message.includes('Video element not available')) {
          errorMessage = 'Video element not ready. Please refresh the page and try again.'
        } else if (error.message.includes('Camera access denied') || error.message.includes('NotAllowedError')) {
          errorMessage = 'Camera access denied. Please click "Allow" when prompted for camera access, or use manual input instead.'
        } else if (error.message.includes('not available') || error.message.includes('NotFoundError')) {
          errorMessage = 'Camera not available on this device. Please use manual input or image upload instead.'
        } else if (error.message.includes('QR Scanner library not loaded')) {
          errorMessage = 'QR Scanner not loaded. Please refresh the page.'
        } else if (error.message.includes('timeout')) {
          errorMessage = 'Camera startup timeout. Please try again or use manual input instead.'
        } else {
          errorMessage = `Camera error: ${error.message}. Please try manual input or image upload instead.`
        }
      }
      
      setScanningError(errorMessage)
    }
  }

  const stopScanning = () => {
    if (qrScannerRef.current) {
      qrScannerRef.current.stop()
      qrScannerRef.current.destroy()
      qrScannerRef.current = null
    }
    setIsScanning(false)
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Validate file type
    if (!file.type.startsWith('image/')) {
      alert('Please select a valid image file (JPG, PNG, GIF, etc.)')
      return
    }

    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      alert('Image file is too large. Please select an image smaller than 10MB.')
      return
    }

    try {
      // Show loading state
      setIsInitializing(true)
      setScanningError('')
      
      // Create image element to load the file
      const img = new Image()
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      
      if (!ctx) {
        throw new Error('Canvas context not available')
      }

      // Load image
      img.onload = async () => {
        try {
          // Set canvas dimensions to image dimensions
          canvas.width = img.width
          canvas.height = img.height
          
          // Draw image to canvas
          ctx.drawImage(img, 0, 0)
          
          // Get image data
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
          
          // Use QrScanner to detect QR code from image data
          const result = await QrScanner.scanImage(img)
          
          if (result) {
            console.log('QR Code detected from image:', result)
            // QR code detected - no alert needed, UI will update automatically
            handleScannedData(result)
          } else {
            setScanningError('No QR code found in the uploaded image. Please try a different image.')
          }
        } catch (error) {
          console.error('Error processing image:', error)
          setScanningError('Error processing the uploaded image. Please make sure it contains a valid QR code.')
        } finally {
          setIsInitializing(false)
        }
      }
      
      img.onerror = () => {
        setIsInitializing(false)
        setScanningError('Error loading the image. Please try a different file.')
      }
      
      // Load the image
      const reader = new FileReader()
      reader.onload = (e) => {
        const imageUrl = e.target?.result as string
        img.src = imageUrl
        setUploadedImagePreview(imageUrl) // Show preview
      }
      reader.readAsDataURL(file)
      
    } catch (error) {
      console.error('Error handling image upload:', error)
      setIsInitializing(false)
      setScanningError('Error processing the uploaded image. Please try again.')
    }
  }

  const handleScannedData = async (data: string) => {
    try {
      console.log('Processing scanned data:', data)
      const parsedData = JSON.parse(data)
      
      if (parsedData.type === 'pet_payment' && parsedData.userId && parsedData.email) {
        console.log('Valid QR format detected, searching for customer:', parsedData.email)
        
        // Verify the scanned customer exists
        const { customers, error } = await customerSearchService.searchCustomers(parsedData.email, user!.id)
        
        if (error) {
          console.error('Error searching customers:', error)
          alert(`Error finding customer: ${error}`)
          return
        }
        
        if (customers.length === 0) {
          alert('Customer not found. Please make sure the QR code is from a valid customer.')
          return
        }
        
        const customer = customers[0]
        console.log('Customer found:', customer)
        setScannedCustomer(customer)
        setActiveTab('scan') // Stay on scan tab but show payment form
        
        // Customer found - no alert needed, UI will update automatically
      } else {
        setScanningError('Invalid QR code format. Please scan a valid customer QR code.')
      }
    } catch (error) {
      console.error('Error parsing scanned data:', error)
      setScanningError('Invalid QR code format. Please scan a valid customer QR code.')
    }
  }

  const handlePaymentSubmit = async () => {
    if (!scannedCustomer || !user) return
    
    const amountNum = parseFloat(amount)
    if (isNaN(amountNum) || amountNum <= 0) {
      setScanningError('Please enter a valid amount')
      return
    }
    
    if (userWallet && amountNum > userWallet.balance) {
      setScanningError('Insufficient balance')
      return
    }
    
    if (!reason.trim()) {
      setScanningError('Please enter a reason for the payment')
      return
    }
    
    setIsSubmitting(true)
    try {
      const { success, error } = await customerPaymentService.createPayment({
        from_user_id: user.id,
        to_user_id: scannedCustomer.id,
        pet_coins_amount: amountNum,
        transfer_reason: reason.trim()
      })

      if (success) {
        // Payment submitted successfully - show success state
        setScanningError('')
        // Reset form
        setScannedCustomer(null)
        setAmount('')
        setReason('')
        setScannedData('')
        setUploadedImagePreview('')
        // Refresh wallet
        await fetchUserWallet()
        // Show success message in UI instead of alert
        setScanningError('Payment request submitted successfully! It will be reviewed by admin.')
      } else {
        setScanningError(`Error submitting payment: ${error}`)
      }
    } catch (err) {
      console.error('Unexpected error:', err)
      setScanningError('An unexpected error occurred')
    } finally {
      setIsSubmitting(false)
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
        <div className="px-3 sm:px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 sm:space-x-3 min-w-0 flex-1">
              <Link href="/dashboard" className="flex items-center space-x-1 sm:space-x-2 text-slate-600 hover:text-slate-900 transition-colors">
                <span className="text-lg sm:text-xl">←</span>
                <span className="text-sm sm:text-lg font-bold text-slate-900">Dashboard</span>
              </Link>
            </div>

            <div className="flex items-center space-x-2 sm:space-x-3">
              {/* Wallet Balance in Navbar - Hidden on mobile, shown in dropdown */}
              {userWallet && (
                <div className="hidden sm:flex items-center bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-200 rounded-lg px-2 sm:px-3 py-1 sm:py-2 shadow-sm">
                  <span className="text-sm sm:text-lg mr-1 sm:mr-2">🪙</span>
                  <div>
                    <p className="text-xs text-slate-600 font-medium">Wallet</p>
                    <p className="text-xs sm:text-sm font-bold text-indigo-900">
                      {formatCoins(userWallet.balance)} <span className="text-xs text-slate-600">PET</span>
                    </p>
                  </div>
                </div>
              )}

              {/* User Dropdown Menu - Mobile Optimized */}
              <div className="relative user-dropdown">
                <button
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  className="flex items-center space-x-1 sm:space-x-2 bg-slate-100 hover:bg-slate-200 text-slate-700 px-2 sm:px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
                >
                  <div className="w-6 h-6 sm:w-8 sm:h-8 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center">
                    <span className="text-white text-xs font-bold">
                      {user.email?.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <span className="hidden sm:inline">{user.email?.split('@')[0]}</span>
                  <svg 
                    className={`w-3 h-3 sm:w-4 sm:h-4 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} 
                    fill="none" 
                    stroke="currentColor" 
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {/* Dropdown Menu - Mobile Optimized */}
                {dropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 sm:w-64 bg-white rounded-xl shadow-xl border border-slate-200 py-2 z-50">
                    {/* User Info */}
                    <div className="px-3 sm:px-4 py-3 border-b border-slate-200">
                      <p className="text-xs sm:text-sm font-medium text-slate-900 truncate" title={user.email}>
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
                      <div className="sm:hidden px-3 sm:px-4 py-3 border-b border-slate-200">
                        <div className="flex items-center justify-between">
                          <span className="text-xs sm:text-sm text-slate-600">Wallet Balance</span>
                          <span className="text-xs sm:text-sm font-bold text-indigo-900">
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
                        className="w-full flex items-center space-x-2 px-3 py-2 text-xs sm:text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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

      <main className="px-3 py-4 sm:px-4 sm:py-6">
        <div className="max-w-4xl mx-auto space-y-4 sm:space-y-6">
          {/* Header Section - Mobile Optimized */}
          <div className="bg-white rounded-xl sm:rounded-2xl shadow-lg border border-slate-200 p-4 sm:p-6">
            <div className="flex items-center space-x-3 sm:space-x-4 mb-4">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-green-500 to-emerald-600 rounded-lg sm:rounded-xl flex items-center justify-center shadow-lg flex-shrink-0">
                <svg className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 truncate">QR Payment</h2>
                <p className="text-xs sm:text-sm text-slate-600 leading-tight">Scan QR codes to send payments or show your QR to receive</p>
              </div>
            </div>

            {/* Tab Navigation - Mobile Optimized */}
            <div className="flex space-x-1 bg-slate-100 rounded-lg p-1">
              <button
                onClick={() => setActiveTab('scan')}
                className={`flex-1 flex items-center justify-center space-x-1 sm:space-x-2 px-2 sm:px-4 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors ${
                  activeTab === 'scan'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                </svg>
                <span className="hidden sm:inline">Scan QR</span>
                <span className="sm:hidden">Scan</span>
              </button>
              <button
                onClick={() => setActiveTab('show')}
                className={`flex-1 flex items-center justify-center space-x-1 sm:space-x-2 px-2 sm:px-4 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors ${
                  activeTab === 'show'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
                <span className="hidden sm:inline">Show QR</span>
                <span className="sm:hidden">Show</span>
              </button>
            </div>
          </div>

          {/* Scan Tab */}
          {activeTab === 'scan' && (
            <div className="space-y-4 sm:space-y-6">
              {/* Scanner Section - Only show if no customer found */}
              {!scannedCustomer && (
                <div className="bg-white rounded-xl sm:rounded-2xl shadow-lg border border-slate-200 p-4 sm:p-6">
                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-4">Scan Customer QR Code</h3>
                  
                  {!isScanning ? (
                  <div className="text-center py-8">
                    {isInitializing && !isScanning ? (
                      <div className="mb-6">
                        <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                        </div>
                        {uploadedImagePreview && (
                          <div className="mb-4">
                            <img 
                              src={uploadedImagePreview} 
                              alt="Uploaded QR Code" 
                              className="max-w-48 max-h-48 mx-auto rounded-lg border-2 border-blue-200"
                            />
                          </div>
                        )}
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                          <p className="text-blue-800 text-sm font-medium mb-2">Processing Image</p>
                          <p className="text-blue-600 text-sm">Analyzing uploaded image for QR code...</p>
                        </div>
                      </div>
                    ) : scanningError ? (
                      <div className="mb-6">
                        {scanningError.includes('successfully') ? (
                          // Success message
                          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                          </div>
                        ) : (
                          // Error message
                          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                            </svg>
                          </div>
                        )}
                        <div className={`border rounded-lg p-4 mb-4 ${
                          scanningError.includes('successfully') 
                            ? 'bg-green-50 border-green-200' 
                            : 'bg-red-50 border-red-200'
                        }`}>
                          <p className={`text-sm font-medium mb-2 ${
                            scanningError.includes('successfully') 
                              ? 'text-green-800' 
                              : 'text-red-800'
                          }`}>
                            {scanningError.includes('successfully') ? 'Success' : 'Error'}
                          </p>
                          <p className={`text-sm ${
                            scanningError.includes('successfully') 
                              ? 'text-green-600' 
                              : 'text-red-600'
                          }`}>
                            {scanningError}
                          </p>
                        </div>
                        {!scanningError.includes('successfully') && (
                          <button
                            onClick={() => {
                              setScanningError('')
                              startScanning()
                            }}
                            className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                          >
                            Try Again
                          </button>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                          <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                          </svg>
                        </div>
                        <p className="text-slate-600 mb-6">Click to start scanning QR code</p>
                      </>
                    )}
                    <div className="space-y-3">
                      <button
                        onClick={startScanning}
                        className="w-full bg-green-500 hover:bg-green-600 text-white px-4 sm:px-6 py-3 rounded-lg font-medium transition-colors shadow-sm hover:shadow-md text-sm sm:text-base"
                      >
                        📷 Start Camera Scanning
                      </button>
                      
                      <div className="text-center">
                        {cameraPermissionGranted === false && (
                          <div className="mb-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                            <p className="text-xs text-yellow-800 font-medium">Camera access denied</p>
                            <p className="text-xs text-yellow-600">Please allow camera access in your browser settings</p>
                          </div>
                        )}
                        <p className="text-xs text-slate-500 mb-3">Having camera issues? Try these alternatives:</p>
                      </div>
                      
                      <div className="w-full">
                        <label className="bg-purple-100 hover:bg-purple-200 text-purple-700 px-3 sm:px-4 py-2 sm:py-3 rounded-lg font-medium transition-colors cursor-pointer flex items-center justify-center text-xs sm:text-sm w-full">
                          📁 Upload Image
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={handleImageUpload}
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="relative">
                      <video
                        ref={videoRef}
                        className="w-full h-64 bg-slate-100 rounded-lg object-cover"
                        playsInline
                        muted
                        autoPlay
                      />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-48 h-48 border-2 border-green-500 border-dashed rounded-lg flex items-center justify-center bg-white bg-opacity-90">
                          <div className="text-center">
                            {isInitializing ? (
                              <>
                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-2"></div>
                                <span className="text-blue-500 font-medium text-sm">Initializing Camera...</span>
                              </>
                            ) : (
                              <>
                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-500 mx-auto mb-2"></div>
                                <span className="text-green-500 font-medium text-sm">Scanning QR Code...</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="flex space-x-3">
                      <button
                        onClick={stopScanning}
                        className="flex-1 bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg font-medium transition-colors"
                      >
                        Stop Scanning
                      </button>
                      <button
                        onClick={() => {
                          stopScanning()
                          startScanning()
                        }}
                        className="flex-1 bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-lg font-medium transition-colors"
                      >
                        Restart Camera
                      </button>
                    </div>
                  </div>
                )}
                </div>
              )}

              {/* Payment Form (shown after scanning) */}
              {scannedCustomer && (
                <div className="bg-white rounded-xl sm:rounded-2xl shadow-lg border border-slate-200 p-4 sm:p-6">
                  <div className="flex items-start justify-between mb-4 sm:mb-6">
                    <div className="flex items-center space-x-2 sm:space-x-3 min-w-0 flex-1">
                      <h3 className="text-base sm:text-lg font-semibold text-slate-900">Send Payment</h3>
                      <div className="flex items-center space-x-1 bg-green-100 text-green-800 px-2 py-1 rounded-full text-xs font-medium flex-shrink-0">
                        <span>✓</span>
                        <span className="hidden sm:inline">Customer Found</span>
                        <span className="sm:hidden">Found</span>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setScannedCustomer(null)
                        setAmount('')
                        setReason('')
                        setScannedData('')
                        setUploadedImagePreview('')
                        setScanningError('')
                      }}
                      className="text-slate-500 hover:text-slate-700 text-xs sm:text-sm font-medium flex-shrink-0 ml-2"
                    >
                      ✕ Clear
                    </button>
                  </div>
                  
                  <form onSubmit={(e) => { e.preventDefault(); handlePaymentSubmit(); }} className="space-y-4 sm:space-y-6">
                    {/* Selected Customer Card - Mobile Optimized */}
                    <div className="p-3 sm:p-4 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-lg sm:rounded-xl">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2 sm:space-x-3 min-w-0 flex-1">
                          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-br from-green-500 to-emerald-600 rounded-full flex items-center justify-center flex-shrink-0">
                            <span className="text-white text-xs sm:text-sm font-medium">
                              {scannedCustomer.email.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-green-900 text-sm sm:text-base truncate" title={scannedCustomer.email}>
                              {scannedCustomer.email}
                            </p>
                            <p className="text-xs sm:text-sm text-green-700">Selected Customer</p>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0 ml-2">
                          <p className="text-xs text-green-600 font-medium">QR Scanned</p>
                          <p className="text-xs text-green-500">✓ Verified</p>
                        </div>
                      </div>
                    </div>

                    {/* Amount - Mobile Optimized */}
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
                        className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 text-sm text-slate-900 placeholder-slate-500"
                        required
                      />
                      <p className="text-xs text-slate-500 mt-1">
                        Available: {formatCoins(userWallet?.balance || 0)} 🪙
                      </p>
                    </div>

                    {/* Reason - Mobile Optimized */}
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
                        className="w-full px-3 sm:px-4 py-2 sm:py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 text-sm text-slate-900 placeholder-slate-500 resize-none"
                        required
                      />
                    </div>

                    {/* Submit Button - Mobile Optimized */}
                    <button
                      type="submit"
                      disabled={isSubmitting || !scannedCustomer || !amount || !reason.trim()}
                      className="w-full bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 disabled:from-slate-400 disabled:to-slate-500 text-white py-3 px-4 sm:px-6 rounded-lg sm:rounded-xl font-medium transition-all duration-200 shadow-lg hover:shadow-xl disabled:shadow-none disabled:cursor-not-allowed text-sm sm:text-base"
                    >
                      {isSubmitting ? (
                        <div className="flex items-center justify-center space-x-2">
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                          <span className="text-sm sm:text-base">Submitting Payment...</span>
                        </div>
                      ) : (
                        <div className="flex items-center justify-center space-x-2">
                          <span>💸</span>
                          <span className="text-sm sm:text-base">Send Payment</span>
                        </div>
                      )}
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* Show Tab - Mobile Optimized */}
          {activeTab === 'show' && (
            <div className="bg-white rounded-xl sm:rounded-2xl shadow-lg border border-slate-200 p-4 sm:p-6">
              <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-4">Your QR Code</h3>
              <p className="text-sm text-slate-600 mb-4 sm:mb-6">Show this QR code to other customers to receive payments</p>
              
              <div className="text-center">
                {qrCodeDataUrl ? (
                  <div className="space-y-3 sm:space-y-4">
                    <img 
                      src={qrCodeDataUrl} 
                      alt="Your QR Code" 
                      className="mx-auto border-2 border-slate-200 rounded-lg max-w-full h-auto"
                      style={{ maxWidth: '280px', width: '100%' }}
                    />
                    <p className="text-xs sm:text-sm text-slate-900 break-all px-2">
                      {user.email}
                    </p>
                    <button
                      onClick={generateQRCode}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors"
                    >
                      Refresh QR Code
                    </button>
                  </div>
                ) : (
                  <div className="py-6 sm:py-8">
                    <div className="animate-spin rounded-full h-6 w-6 sm:h-8 sm:w-8 border-b-2 border-green-600 mx-auto"></div>
                    <p className="mt-3 sm:mt-4 text-slate-600 text-sm">Generating QR code...</p>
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
