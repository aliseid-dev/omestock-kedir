import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Banknote,
  CreditCard,
  Building,
  CheckCircle,
  AlertCircle,
  Sparkles,
  ArrowRight,
  Search,
  ChevronUp,
  X,
  Lock,
  Eye,
  Store,
  Warehouse,
  Coins,
  History,
  Wallet,
  Receipt,
  Award,
  Filter,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Check
} from 'lucide-react'
import { useTenant } from '../context/TenantContext'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { Modal } from '../components/ui/Modal'
import { SaleReceiptModal } from '../components/SaleReceiptModal'
import { formatCurrency, formatProductCode, matchesProductSearch, getProductCommissionRate, getDefaultCommissionRate, isOilInLiter } from '../lib/utils'
import { ETHIOPIAN_PAYMENT_PROVIDERS, DEFAULT_BANK } from '../lib/ethiopian-banks'

export { getProductCommissionRate }

export function PosPage() {
  const { stores, warehouses, products, staff, sales = [], recordSale, currentUserCommissionStats, commissionsEnabled, tenantName } = useTenant()
  const { currentUser, isOwner } = useAuth()
  const { toast } = useToast()

  // Permission check for credit / unpaid sales
  const currentStaffMember = staff?.find(s => s.userId === currentUser?.id || s.email === currentUser?.email || s.id === currentUser?.id)
  const canMakeCreditSales = isOwner || (currentStaffMember?.allowCreditSales !== false)

  // Location selection: Supports both Retail Stores & Central Warehouses (for direct warehouse sales)
  // Format of key: "store:<id>" or "warehouse:<id>"
  const defaultLocationKey = currentUser?.storeId 
    ? `store:${currentUser.storeId}` 
    : (stores?.[0]?.id ? `store:${stores[0].id}` : (warehouses?.[0]?.id ? `warehouse:${warehouses[0].id}` : ''))
  const [selectedLocationKey, setSelectedLocationKey] = useState(defaultLocationKey)

  // Enforce salesperson assigned store if not owner, and auto-sync on load
  useEffect(() => {
    if (!isOwner && currentUser?.storeId) {
      setSelectedLocationKey(`store:${currentUser.storeId}`)
    } else if (!selectedLocationKey && (stores?.[0]?.id || warehouses?.[0]?.id)) {
      setSelectedLocationKey(stores?.[0]?.id ? `store:${stores[0].id}` : `warehouse:${warehouses[0].id}`)
    }
  }, [currentUser?.id, currentUser?.storeId, isOwner, stores, warehouses, selectedLocationKey])

  // Active Location resolution (Store or Warehouse)
  const isSelectedWarehouse = Boolean(selectedLocationKey?.startsWith('warehouse:'))
  const rawLocationId = selectedLocationKey ? selectedLocationKey.replace(/^(store|warehouse):/, '') : ''

  const activeLocation = useMemo(() => {
    if (isSelectedWarehouse) {
      const wh = warehouses?.find(w => w.id === rawLocationId) || warehouses?.[0]
      if (wh) {
        return {
          ...wh,
          isWarehouse: true,
          stock: wh.stock || {},
          label: wh.name.toLowerCase().includes('warehouse') ? wh.name : `${wh.name} (Warehouse)`
        }
      }
    }
    const st = stores?.find(s => s.id === rawLocationId) || stores?.[0]
    if (st) {
      return {
        ...st,
        isWarehouse: false,
        stock: st.stock || {},
        label: st.name
      }
    }
    // Fallback to warehouse if no stores exist
    if (warehouses?.[0]) {
      return {
        ...warehouses[0],
        isWarehouse: true,
        stock: warehouses[0].stock || {},
        label: warehouses[0].name.toLowerCase().includes('warehouse') ? warehouses[0].name : `${warehouses[0].name} (Warehouse)`
      }
    }
    // Safe default to prevent null reference errors
    return {
      id: 'default',
      name: 'Main Location',
      isWarehouse: false,
      stock: {},
      label: 'Main Location'
    }
  }, [selectedLocationKey, isSelectedWarehouse, rawLocationId, warehouses, stores])

  // Backward-compatibility alias for all cart & stock logic
  const activeStore = activeLocation

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false)
  const categoryDropdownRef = useRef(null)

  // Close category dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(event.target)) {
        setIsCategoryDropdownOpen(false)
      }
    }
    if (isCategoryDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('touchstart', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
    }
  }, [isCategoryDropdownOpen])

  // Cart: [{ product, quantity, customPrice, commissionAmount }]
  const [cart, setCart] = useState([])
  const [paymentMethod, setPaymentMethod] = useState('Cash') // 'Cash' | 'Banking' | 'Credit'
  const [selectedBank, setSelectedBank] = useState(DEFAULT_BANK)
  const [customBankName, setCustomBankName] = useState('')
  const [bankRef, setBankRef] = useState('')
  
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [customerTin, setCustomerTin] = useState('')
  const [showCustomerSuggestions, setShowCustomerSuggestions] = useState(false)
  const [lastCompletedSale, setLastCompletedSale] = useState(null)

  // Unique past customers from sales history for autofill
  const pastCustomers = useMemo(() => {
    const map = new Map()
    ;(sales || []).forEach((s) => {
      const rawName = (s.customerName || '').trim()
      if (!rawName || rawName.toLowerCase() === 'walk-in customer') return
      const key = rawName.toLowerCase()
      const existing = map.get(key)
      const phone = (s.customerPhone || '').trim()
      const tin = (s.customerTin || '').trim()
      if (!existing) {
        map.set(key, { name: rawName, phone, tin })
      } else {
        if (!existing.phone && phone) existing.phone = phone
        if (!existing.tin && tin) existing.tin = tin
      }
    })
    return Array.from(map.values())
  }, [sales])

  const customerSuggestions = useMemo(() => {
    const q = customerName.trim().toLowerCase()
    if (!q) return []
    return pastCustomers
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.phone && c.phone.toLowerCase().includes(q)) ||
          (c.tin && c.tin.toLowerCase().includes(q))
      )
      .slice(0, 6)
  }, [pastCustomers, customerName])
  
  // Desktop Side-by-Side Cart & Mobile Sheet States
  const [isDesktopCartCollapsed, setIsDesktopCartCollapsed] = useState(false)
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false)
  const [justAddedId, setJustAddedId] = useState(null)

  // Commission Breakdown Modal State
  const [isCommissionModalOpen, setIsCommissionModalOpen] = useState(false)
  const [commissionActiveTab, setCommissionActiveTab] = useState('unsettled') // 'unsettled' | 'settled'

  // Multi-Store Inventory Lookup Modal State
  const [isMultiStoreModalOpen, setIsMultiStoreModalOpen] = useState(false)
  const [inspectProduct, setInspectProduct] = useState(null)
  const [inspectSearchQuery, setInspectSearchQuery] = useState('')

  // Filtered products for inspection modal
  const inspectFilteredProducts = useMemo(() => {
    return products.filter(p => matchesProductSearch(p, inspectSearchQuery))
  }, [products, inspectSearchQuery])

  // Only show products that are actually in stock at the selected Store / Warehouse
  const locationProducts = useMemo(() => {
    if (!activeStore) return []
    const stockMap = activeStore.stock || {}
    return products.filter(p => Number(stockMap[p.id] || 0) > 0)
  }, [products, activeStore])

  // Available categories for filtering (scoped to selected location)
  const availableCategories = useMemo(() => {
    const cats = new Set(locationProducts.map(p => p.category).filter(Boolean))
    return ['All', ...Array.from(cats)]
  }, [locationProducts])

  // Count of items per category in active location
  const categoryCounts = useMemo(() => {
    const counts = { All: locationProducts.length }
    locationProducts.forEach(p => {
      if (p.category) {
        counts[p.category] = (counts[p.category] || 0) + 1
      }
    })
    return counts
  }, [locationProducts])

  // Filtered Products by Search Query and Category (scoped to selected location)
  const filteredProducts = useMemo(() => {
    return locationProducts.filter(p => {
      const matchesSearch = matchesProductSearch(p, searchQuery)
      const matchesCategory = selectedCategory === 'All' || p.category === selectedCategory
      return matchesSearch && matchesCategory
    })
  }, [locationProducts, searchQuery, selectedCategory])

  // Add product to cart with instant tactile feedback
  const handleAddToCart = (product) => {
    const existing = cart.find(item => item.product.id === product.id)
    const currentStoreStock = activeStore?.stock?.[product.id] || 0

    if (existing) {
      if (existing.quantity >= currentStoreStock) {
        toast.warning('Stock Limit', `Cannot add more than available store stock (${currentStoreStock} units).`)
        return
      }
      setCart(cart.map(item => {
        if (item.product.id === product.id) {
          const newQty = item.quantity + 1
          const unitPrice = item.customPrice !== undefined && !isNaN(item.customPrice) ? item.customPrice : (product.sellingPrice || 0)
          const commRate = getProductCommissionRate(product)
          const commissionAmount = (unitPrice * newQty * commRate) / 100
          return { ...item, quantity: newQty, commissionAmount }
        }
        return item
      }))
    } else {
      if (currentStoreStock <= 0) {
        toast.warning('Out of Stock', `"${product.name}" is currently out of stock at this location!`)
        return
      }
      const unitPrice = product.sellingPrice || 0
      const commRate = getProductCommissionRate(product)
      const commissionAmount = (unitPrice * 1 * commRate) / 100
      setCart([...cart, { product, quantity: 1, customPrice: unitPrice, commissionAmount }])

      // Auto-expand cart on desktop if it was collapsed so user immediately sees their items
      setIsDesktopCartCollapsed(false)
    }

    // Instant tactile feedback on row/button
    setJustAddedId(product.id)
    setTimeout(() => {
      setJustAddedId(curr => (curr === product.id ? null : curr))
    }, 400)
  }

  // Update custom selling price for an item in cart (supports price negotiation / price ranges)
  const handleSetCustomPrice = (productId, newPriceStr) => {
    const item = cart.find(i => i.product.id === productId)
    if (!item) return

    if (newPriceStr === '') {
      setCart(cart.map(i => (i.product.id === productId ? { ...i, customPrice: '', commissionAmount: 0 } : i)))
      return
    }
    if (!/^\d*\.?\d*$/.test(newPriceStr)) return

    const parsedPrice = parseFloat(newPriceStr)
    const validPrice = isNaN(parsedPrice) || parsedPrice < 0 ? 0 : parsedPrice

    setCart(cart.map(i => {
      if (i.product.id === productId) {
        const qty = Number(i.quantity) || 0
        const commRate = getProductCommissionRate(i.product)
        const commissionAmount = (validPrice * qty * commRate) / 100
        return { ...i, customPrice: newPriceStr.endsWith('.') ? newPriceStr : validPrice, commissionAmount }
      }
      return i
    }))
  }

  // Update item quantity (via stepper or manual numeric typing)
  const handleSetQuantity = (productId, newQuantityStr) => {
    const item = cart.find(i => i.product.id === productId)
    if (!item) return

    // Allow clearing the input temporarily so user can type e.g. 99
    if (newQuantityStr === '') {
      setCart(cart.map(i => (i.product.id === productId ? { ...i, quantity: '', commissionAmount: 0 } : i)))
      return
    }
    if (!/^\d+$/.test(newQuantityStr)) return

    const currentStoreStock = activeStore?.stock?.[productId] || 0
    let parsedQty = parseInt(newQuantityStr, 10)

    if (parsedQty > currentStoreStock) {
      toast.warning('Max Stock', `Max available stock at ${activeStore?.name || 'this location'} is ${currentStoreStock}.`)
      parsedQty = currentStoreStock
    }

    setCart(cart.map(i => {
      if (i.product.id === productId) {
        const unitPrice = i.customPrice !== undefined && i.customPrice !== '' && !isNaN(i.customPrice) ? Number(i.customPrice) : (i.product.sellingPrice || 0)
        const commRate = getProductCommissionRate(i.product)
        const commissionAmount = (unitPrice * parsedQty * commRate) / 100
        return { ...i, quantity: parsedQty, commissionAmount }
      }
      return i
    }))
  }

  const handleQuantityBlur = (productId) => {
    const item = cart.find(i => i.product.id === productId)
    if (!item) return
    const qty = Number(item.quantity)
    if (!qty || qty <= 0) {
      handleSetQuantity(productId, '1')
    }
  }

  const handleUpdateQuantityDelta = (productId, delta) => {
    const item = cart.find(i => i.product.id === productId)
    if (!item) return
    const newQty = item.quantity + delta
    if (newQty <= 0) {
      handleRemoveItem(productId)
    } else {
      handleSetQuantity(productId, String(newQty))
    }
  }

  // Remove item
  const handleRemoveItem = (productId) => {
    setCart(cart.filter(item => item.product.id !== productId))
  }

  // Open Multi-Store Stock Modal for an item
  const handleInspectStock = (e, product) => {
    e.stopPropagation()
    setInspectProduct(product)
    setInspectSearchQuery('')
    setIsMultiStoreModalOpen(true)
  }

  // Cart Totals
  const totalItemsCount = cart.reduce((sum, item) => sum + item.quantity, 0)
  const totalAmount = cart.reduce((sum, item) => {
    const unitPrice = item.customPrice !== undefined && !isNaN(item.customPrice) ? item.customPrice : (item.product.sellingPrice || 0)
    return sum + (unitPrice * item.quantity)
  }, 0)
  const totalCommission = cart.reduce((sum, item) => sum + (item.commissionAmount || 0), 0)

  const [isCheckingOut, setIsCheckingOut] = useState(false)

  // Submit Sale
  const handleCheckout = async (e) => {
    if (e) e.preventDefault()
    if (cart.length === 0 || isCheckingOut) return

    if (paymentMethod === 'Credit' && !customerName.trim()) {
      toast.warning('Customer Required', 'Please enter a Customer or Company Name for Credit sales.')
      return
    }

    let bankProviderName = null
    if (paymentMethod === 'Banking') {
      const bankObj = ETHIOPIAN_PAYMENT_PROVIDERS.find(b => b.id === selectedBank)
      bankProviderName = selectedBank === 'other' ? (customBankName.trim() || 'Other Bank') : bankObj?.name
    }

    const salePayload = {
      storeId: activeStore?.id,
      storeName: activeStore?.name,
      paymentMethod,
      bankProvider: bankProviderName,
      bankRef: bankRef.trim() || undefined,
      customerName: customerName.trim() || 'Walk-in Customer',
      customerPhone: customerPhone.trim() || undefined,
      customerTin: customerTin.trim() || undefined,
      totalAmount,
      items: cart.map(item => {
        const unitPrice = item.customPrice !== undefined && !isNaN(item.customPrice) ? item.customPrice : (item.product.sellingPrice || 0)
        return {
          productId: item.product.id,
          productName: item.product.name,
          quantity: item.quantity,
          unitPrice,
          costPrice: item.product.costPrice,
          commissionRate: getProductCommissionRate(item.product),
          commissionAmount: item.commissionAmount,
        }
      })
    }

    setIsCheckingOut(true)

    try {
      const createdSale = await recordSale(salePayload, currentUser)
      if (createdSale) {
        setCart([])
        setCustomerName('')
        setCustomerPhone('')
        setCustomerTin('')
        setShowCustomerSuggestions(false)
        setBankRef('')
        setIsMobileCartOpen(false)
        setLastCompletedSale(createdSale)
      }
    } catch (err) {
      console.error('Sale recording failed:', err)
      toast.error('Sale Failed', 'Sale could not be saved to the database. Please try again.')
    } finally {
      setIsCheckingOut(false)
    }
  }

  // Reusable Checkout Form
  const renderCheckoutForm = () => (
    <div className="space-y-4">
      {/* Cart Items List with Direct Manual Numeric Input & Unit Price editing */}
      <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
        {cart.length === 0 ? (
          <div className="text-center py-8 text-ink-muted text-xs">
            Cart is empty. Tap products to add them.
          </div>
        ) : (
          cart.map(({ product, quantity, commissionAmount, customPrice }) => {
            const currentStoreStock = activeStore?.stock?.[product.id] || 0
            const activePrice = customPrice !== undefined && !isNaN(customPrice) ? customPrice : (product.sellingPrice || 0)
            return (
              <div key={product.id} className="p-3 rounded-xl bg-subtle border border-border space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 pr-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="font-bold text-ink-primary line-clamp-1">{product.name}</p>
                    </div>
                    <p className="text-[11px] text-ink-secondary mt-0.5">
                      Comm ({getProductCommissionRate(product)}%): +{formatCurrency(commissionAmount)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(product.id)}
                    className="p-1 text-ink-muted hover:text-status-danger-text touch-manipulation"
                    title="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border">
                  {/* Unit Selling Price input (no browser spinners, flexible for negotiation) */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-ink-secondary font-medium">Price:</span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={activePrice}
                      onChange={(e) => handleSetCustomPrice(product.id, e.target.value)}
                      onBlur={() => {
                        if (activePrice === '' || isNaN(Number(activePrice))) {
                          handleSetCustomPrice(product.id, String(product.sellingPrice || 0))
                        }
                      }}
                      className="w-20 h-7 px-2 text-xs font-bold tabular-nums text-ink-primary bg-surface border border-border rounded-md focus:outline-none focus:ring-1 focus:ring-accent/30"
                    />
                    <span className="text-[10px] text-ink-muted">ETB</span>
                  </div>

                  {/* Manual Quantity Input & Stepper */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleUpdateQuantityDelta(product.id, -1)}
                      className="w-7 h-7 rounded-lg bg-surface border border-border flex items-center justify-center hover:bg-subtle touch-manipulation active:scale-95 cursor-pointer"
                    >
                      <Minus className="w-3 h-3 text-ink-secondary" />
                    </button>

                    <input
                      type="text"
                      inputMode="numeric"
                      value={quantity}
                      onChange={(e) => handleSetQuantity(product.id, e.target.value)}
                      onBlur={() => handleQuantityBlur(product.id)}
                      className="w-11 h-7 text-center font-extrabold tabular-nums text-ink-primary bg-surface border border-border rounded-md text-xs focus:outline-none focus:ring-1 focus:ring-accent/30"
                    />

                    <button
                      type="button"
                      onClick={() => handleUpdateQuantityDelta(product.id, 1)}
                      className="w-7 h-7 rounded-lg bg-surface border border-border flex items-center justify-center hover:bg-subtle touch-manipulation active:scale-95 cursor-pointer"
                    >
                      <Plus className="w-3 h-3 text-ink-secondary" />
                    </button>
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Calculations */}
      {cart.length > 0 && (
        <div className="pt-3 border-t border-border space-y-2">
          <div className="flex items-center justify-between text-xs text-ink-secondary">
            <span>Subtotal:</span>
            <span className="font-semibold text-ink-primary">{formatCurrency(totalAmount)}</span>
          </div>
          {commissionsEnabled && (
            <div className="flex items-center justify-between text-xs text-status-success-text bg-status-success-bg px-3 py-2 rounded-xl font-medium border border-border">
              <span className="flex items-center gap-1.5 font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-status-success-text" />
                Your Commission:
              </span>
              <span className="font-bold text-sm">+{formatCurrency(totalCommission)}</span>
            </div>
          )}
          <div className="flex items-center justify-between text-sm font-bold text-ink-primary pt-1">
            <span>Total Payable:</span>
            <span className="text-lg text-status-success-text font-extrabold">{formatCurrency(totalAmount)}</span>
          </div>
        </div>
      )}

      {/* Payment Method Selector Tiles */}
      <div className="pt-1">
        <label className="block text-xs font-bold text-ink-secondary mb-2">
          Payment Method:
        </label>
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: 'Cash', icon: Banknote },
            { id: 'Banking', icon: Building },
            { id: 'Credit', icon: CreditCard, disabled: !canMakeCreditSales }
          ].map(method => (
            <button
              key={method.id}
              type="button"
              disabled={method.disabled}
              onClick={() => !method.disabled && setPaymentMethod(method.id)}
              className={`p-3 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all touch-manipulation ${
                method.disabled
                  ? 'border-border bg-subtle text-ink-muted opacity-60 cursor-not-allowed'
                  : paymentMethod === method.id
                  ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                  : 'bg-surface border-border text-ink-secondary hover:bg-subtle'
              }`}
              title={method.disabled ? 'Unpaid / Credit sales access disabled by owner' : ''}
            >
              <method.icon className="w-4 h-4" />
              <span>{method.id}</span>
              {method.disabled && (
                <span className="text-[9px] font-medium text-ink-muted -mt-1">Locked</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Ethiopian Banking & Telebirr Sub-options */}
      {paymentMethod === 'Banking' && (
        <div className="p-3.5 bg-subtle border border-border rounded-xl space-y-2.5 text-xs animate-in fade-in">
          <div className="flex items-center justify-between">
            <span className="font-bold text-ink-primary">Select Bank / Digital Wallet:</span>
            <Badge variant="info">Ethiopian Providers</Badge>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {ETHIOPIAN_PAYMENT_PROVIDERS.slice(0, 6).map(prov => (
              <button
                key={prov.id}
                type="button"
                onClick={() => setSelectedBank(prov.id)}
                className={`px-2.5 py-2 rounded-xl text-left text-xs font-bold transition-all border ${
                  selectedBank === prov.id
                    ? 'bg-primary text-primary-foreground border-blue-700 shadow-2xs'
                    : 'bg-surface text-ink-secondary border-border hover:bg-subtle'
                }`}
              >
                {prov.short}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1">More Banks / Providers:</label>
            <select
              value={selectedBank}
              onChange={(e) => setSelectedBank(e.target.value)}
              className="w-full text-xs p-2 bg-surface border border-border rounded-lg font-medium"
            >
              {ETHIOPIAN_PAYMENT_PROVIDERS.map(prov => (
                <option key={prov.id} value={prov.id}>{prov.name}</option>
              ))}
            </select>
          </div>

          {selectedBank === 'other' && (
            <div>
              <label className="block text-[11px] font-semibold text-ink-secondary mb-1">Custom Bank Name:</label>
              <input
                type="text"
                placeholder="e.g. Enat Bank, Berhan Bank"
                value={customBankName}
                onChange={(e) => setCustomBankName(e.target.value)}
                className="w-full text-xs px-2.5 py-1.5 bg-surface border border-border rounded-lg"
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1">Transaction Ref / Slip # (Optional):</label>
            <input
              type="text"
              placeholder="e.g. FT26089ABC or Telebirr Trans ID"
              value={bankRef}
              onChange={(e) => setBankRef(e.target.value)}
              className="w-full text-xs px-2.5 py-1.5 bg-surface border border-border rounded-lg"
            />
          </div>
        </div>
      )}

      {/* Customer Details (Optional for Cash/Banking, Name required for Credit) */}
      <div className="p-3 bg-subtle border border-border rounded-xl space-y-2.5 text-xs">
        {paymentMethod === 'Credit' && (
          <div className="flex items-center gap-1.5 text-status-warning-text font-bold pb-1">
            <AlertCircle className="w-4 h-4 text-status-warning-text shrink-0" />
            <span>Credit Sale &bull; Logged to Unpaid Sales list</span>
          </div>
        )}
        <div className="relative">
          <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
            Customer {paymentMethod === 'Credit' ? '*' : '(Optional)'}
          </label>
          <input
            type="text"
            required={paymentMethod === 'Credit'}
            placeholder="Walk-in Customer or search previous..."
            value={customerName}
            onFocus={() => setShowCustomerSuggestions(true)}
            onBlur={() => setTimeout(() => setShowCustomerSuggestions(false), 150)}
            onChange={(e) => {
              setCustomerName(e.target.value)
              setShowCustomerSuggestions(true)
            }}
            className="w-full text-xs px-3 py-2 bg-surface border border-border rounded-lg text-ink-primary focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
          {showCustomerSuggestions && customerName.trim().length > 0 && customerSuggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1 z-30 bg-surface border border-border rounded-xl shadow-lg max-h-44 overflow-y-auto divide-y divide-border">
              {customerSuggestions.map((cust, idx) => (
                <button
                  key={`${cust.name}-${idx}`}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault()
                    setCustomerName(cust.name)
                    if (cust.phone) setCustomerPhone(cust.phone)
                    if (cust.tin) setCustomerTin(cust.tin)
                    setShowCustomerSuggestions(false)
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-subtle transition-colors flex items-center justify-between gap-2"
                >
                  <span className="font-semibold text-ink-primary truncate">{cust.name}</span>
                  <span className="text-[10px] text-ink-muted tabular-nums shrink-0">
                    {[cust.phone, cust.tin ? `TIN: ${cust.tin}` : ''].filter(Boolean).join(' · ')}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1">Phone (Optional)</label>
            <input
              type="tel"
              placeholder="+251-91-..."
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-surface border border-border rounded-lg text-ink-primary tabular-nums focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1">TIN Number (Optional)</label>
            <input
              type="text"
              placeholder="e.g. 0012345678"
              value={customerTin}
              onChange={(e) => setCustomerTin(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-surface border border-border rounded-lg text-ink-primary tabular-nums focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </div>
        </div>
      </div>

      {/* Checkout Submit Button */}
      <Button
        variant="primary"
        size="lg"
        disabled={cart.length === 0 || isCheckingOut}
        onClick={handleCheckout}
        className="w-full font-bold shadow-md min-h-[48px] text-base"
      >
        {isCheckingOut ? (
          <span>Saving Sale...</span>
        ) : (
          <>
            <span>Complete Sale &bull; {formatCurrency(totalAmount)}</span>
            <ArrowRight className="w-4 h-4 ml-1.5" />
          </>
        )}
      </Button>
    </div>
  )

  return (
    <div className="space-y-4 sm:space-y-6 pb-28 sm:pb-8 animate-in fade-in duration-200">
      
      {/* POS Top Header: Inline Title + Commission Pill + Location Selector */}
      <div className="flex items-center justify-between gap-2 w-full flex-wrap sm:flex-nowrap">
        <h1 className="text-xl sm:text-2xl font-black tracking-tight text-ink-primary flex items-center gap-2 shrink-0">
          <ShoppingCart className="w-5 h-5 sm:w-6 sm:h-6 text-status-success-text" />
          <span>POS</span>
        </h1>

        <div className="flex items-center gap-2 ml-auto">
          {/* Re-expand Cart button if collapsed on desktop */}
          {isDesktopCartCollapsed && (
            <button
              type="button"
              onClick={() => setIsDesktopCartCollapsed(false)}
              className="hidden lg:inline-flex items-center gap-2 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-primary hover:opacity-90 text-primary-foreground text-xs font-bold shadow-md shadow-slate-900/15 cursor-pointer active:scale-95 transition-all shrink-0"
              title="Show side-by-side sale order"
            >
              <div className="relative flex items-center justify-center">
                <ShoppingCart className="w-4 h-4 text-status-success-text" />
                {totalItemsCount > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[17px] h-[17px] px-1 flex items-center justify-center text-[10px] font-black bg-primary text-ink-primary rounded-full shadow-2xs leading-none">
                    {totalItemsCount}
                  </span>
                )}
              </div>
              <span>Show Order</span>
              {totalItemsCount > 0 && (
                <span className="text-status-success-text font-black">{formatCurrency(totalAmount)}</span>
              )}
            </button>
          )}

          {/* Commission Badge for Current User */}
          {commissionsEnabled && (
            <button
              type="button"
              onClick={() => setIsCommissionModalOpen(true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer shadow-2xs active:scale-95 ${
                (currentUserCommissionStats?.unsettledAmount || 0) > 0
                  ? 'bg-status-success-bg text-status-success-text border-border hover:bg-status-success-bg ring-2 ring-accent/20'
                  : 'bg-subtle text-ink-secondary border-border hover:bg-subtle'
              }`}
              title="Click to view your commission breakdown & payout history"
            >
              <Coins className="w-3.5 h-3.5 text-status-warning-text shrink-0" />
              <span className="hidden md:inline text-ink-secondary">Commission:</span>
              {(currentUserCommissionStats?.unsettledAmount || 0) > 0 ? (
                <span className="font-black text-status-success-text">
                  +{formatCurrency(currentUserCommissionStats.unsettledAmount)}
                </span>
              ) : (
                <span className="font-semibold text-ink-muted text-[11px]">
                  0
                </span>
              )}
            </button>
          )}

          {/* Location Selector */}
          {!isOwner ? (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-2 bg-subtle rounded-xl border border-border text-xs font-bold text-ink-primary shrink-0">
              <Lock className="w-3.5 h-3.5 text-ink-secondary shrink-0" />
              <span className="truncate max-w-[100px] sm:max-w-none">
                Store: <span className="text-status-success-text">{activeLocation?.name}</span>
              </span>
            </div>
          ) : (
            <div className="relative w-auto min-w-[120px] max-w-[170px] sm:min-w-[200px] sm:max-w-[260px]">
              <select
                value={selectedLocationKey}
                onChange={(e) => setSelectedLocationKey(e.target.value)}
                className="w-full text-xs font-bold bg-surface border-2 border-border rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 text-ink-primary shadow-2xs focus:ring-2 focus:ring-accent/30 focus:outline-none cursor-pointer truncate"
              >
                <optgroup label="Retail Stores">
                  {stores.map(store => (
                    <option key={`store:${store.id}`} value={`store:${store.id}`}>
                      {store.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Warehouses (Direct Sale)">
                  {warehouses.map(wh => (
                    <option key={`warehouse:${wh.id}`} value={`warehouse:${wh.id}`}>
                      {wh.name.toLowerCase().includes('warehouse') ? wh.name : `${wh.name} (Warehouse)`}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Official Sale Receipt Confirmation Modal (Shared with HistoryPage) */}
      <SaleReceiptModal
        sale={lastCompletedSale}
        onClose={() => setLastCompletedSale(null)}
        tenantName={tenantName}
        title="Sale Completed — Receipt"
        closeLabel="Done • New Sale"
      />

      {/* Search Bar, Category Filter & Multi-Store Stock Quick Lookup */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          {/* Search Input */}
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Search products by name, code, category..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full text-xs sm:text-sm pl-10 pr-9 py-2.5 bg-surface border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-accent/30 min-h-[44px]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-3 text-ink-muted hover:text-ink-secondary"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Category Filter Dropdown (in between Search and Stock) */}
          {availableCategories.length > 1 && (
            <div className="relative shrink-0" ref={categoryDropdownRef}>
              <button
                type="button"
                onClick={() => setIsCategoryDropdownOpen(prev => !prev)}
                className={`flex items-center justify-center gap-1.5 px-3 min-h-[44px] rounded-xl border text-xs font-bold transition-all cursor-pointer shadow-2xs ${
                  selectedCategory !== 'All'
                    ? 'bg-primary text-primary-foreground border-primary hover:opacity-90'
                    : 'bg-surface text-ink-secondary border-border hover:bg-subtle hover:border-border'
                }`}
                title="Filter by category"
                aria-label="Filter by category"
              >
                <Filter className="w-4 h-4" />
                <span className="hidden sm:inline">
                  {selectedCategory === 'All' ? 'Categories' : selectedCategory}
                </span>
                {selectedCategory !== 'All' ? (
                  <span className="w-2 h-2 rounded-full bg-status-success-bg shrink-0 sm:hidden" />
                ) : (
                  <ChevronDown className={`w-3.5 h-3.5 text-ink-muted transition-transform duration-200 hidden sm:inline ${isCategoryDropdownOpen ? 'rotate-180' : ''}`} />
                )}
              </button>

              {/* Category Dropdown Menu */}
              {isCategoryDropdownOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 max-w-[calc(100vw-32px)] bg-surface rounded-2xl shadow-xl border border-border py-1.5 z-40 animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-3.5 py-2 border-b border-border flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                      Filter Category
                    </span>
                    {selectedCategory !== 'All' && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategory('All')
                          setIsCategoryDropdownOpen(false)
                        }}
                        className="text-[11px] font-bold text-status-success-text hover:text-status-success-text cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>

                  <div className="max-h-64 overflow-y-auto py-1 divide-y divide-slate-50">
                    {availableCategories.map(cat => {
                      const isSelected = selectedCategory === cat
                      const count = categoryCounts[cat] ?? 0
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setSelectedCategory(cat)
                            setIsCategoryDropdownOpen(false)
                          }}
                          className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs text-left transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-primary text-primary-foreground font-bold'
                              : 'text-ink-secondary hover:bg-subtle font-medium'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate pr-2">
                            {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-status-success-text" />}
                            <span className="truncate">{cat === 'All' ? 'All Categories' : cat}</span>
                          </div>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded-full shrink-0 font-bold ${
                              isSelected
                                ? 'bg-slate-800 text-ink-muted'
                                : 'bg-subtle text-ink-secondary'
                            }`}
                          >
                            {count}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Global Multi-Store Inventory Lookup Button */}
          <Button
            variant="outline"
            size="md"
            onClick={() => {
              if (!inspectProduct && products.length > 0) {
                setInspectProduct(products[0])
              }
              setInspectSearchQuery('')
              setIsMultiStoreModalOpen(true)
            }}
            className="shrink-0 flex items-center gap-1.5 text-xs font-bold min-h-[44px]"
            title="Check stock across all branches"
          >
            <Store className="w-4 h-4 text-status-success-text" />
            <span className="hidden sm:inline">Check Other Stores</span>
            <span className="sm:hidden">Stock</span>
          </Button>
        </div>

        {/* Active Category Filter Tag (if filtered) */}
        {selectedCategory !== 'All' && (
          <div className="flex items-center gap-1.5 pt-0.5">
            <span className="text-[11px] font-bold text-ink-muted uppercase tracking-wider">Filtered:</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold bg-primary text-primary-foreground shadow-2xs">
              <Filter className="w-3 h-3 text-status-success-text" />
              <span>{selectedCategory}</span>
              <button
                type="button"
                onClick={() => setSelectedCategory('All')}
                className="p-0.5 rounded-full hover:opacity-90 text-ink-muted hover:text-white cursor-pointer"
                title="Clear category filter"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          </div>
        )}
      </div>

      {/* Product Catalog & Desktop Side-by-Side Sale Order Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        
        {/* Left: Product Catalog (Spacious 8 columns / 67% width when open, 12 columns if collapsed) */}
        <div className={`space-y-3 transition-all duration-200 ${isDesktopCartCollapsed ? 'lg:col-span-12' : 'lg:col-span-8'}`}>
          <div className="flex items-center justify-between px-1">
           

            {/* If Cart is collapsed on desktop, show re-expand button */}
            {isDesktopCartCollapsed && (
              <button
                type="button"
                onClick={() => setIsDesktopCartCollapsed(false)}
                className="hidden lg:inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold shadow-xs hover:opacity-90 transition-all cursor-pointer"
              >
                <ShoppingCart className="w-3.5 h-3.5 text-status-success-text" />
                <span>Show Sale Order</span>
                {totalItemsCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-primary text-ink-primary text-[10px] font-black">
                    {totalItemsCount}
                  </span>
                )}
              </button>
            )}
          </div>

          {filteredProducts.length === 0 ? (
            <div className="text-center py-12 bg-surface rounded-2xl border border-border text-ink-muted text-sm">
              No products found matching your search or category filter.
            </div>
          ) : (
            /* ══════════════════════════════════════════════════════════════════ */
            /* TABLE DESIGN: Spacious, Uncramped, Instant +/- Stepper & Add       */
            /* ══════════════════════════════════════════════════════════════════ */
            <div className="bg-surface rounded-2xl border border-border shadow-xs overflow-hidden">
              <div className="w-full overflow-x-auto">
                <table className="w-full table-fixed text-left border-collapse">
                  <colgroup>
                    <col className="w-auto" />
                    <col className="hidden md:table-column md:w-[130px]" />
                    <col className="w-[65px] sm:w-[85px]" />
                    <col className="w-[95px] sm:w-[125px]" />
                    <col className="w-[80px] sm:w-[95px]" />
                  </colgroup>
                  <thead>
                    <tr className="bg-subtle border-b border-border text-[11px] font-black text-ink-secondary uppercase tracking-wider">
                      <th className="py-2.5 pl-3 pr-1 sm:px-4">Item</th>
                      <th className="py-2.5 px-3 hidden md:table-cell">Category</th>
                      <th className="py-2.5 px-1 sm:px-2 text-center">Stock</th>
                      <th className="py-2.5 px-1 sm:px-2 text-right sm:text-left">Price</th>
                      <th className="py-2.5 px-1 sm:px-2 text-center">
                        <span className="hidden sm:inline">Action</span>
                        <span className="sm:hidden">Add</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-xs sm:text-sm">
                    {filteredProducts.map((product) => {
                      const stockAtStore = activeStore?.stock?.[product.id] || 0
                      const isLow = stockAtStore > 0 && stockAtStore <= (product.minStockThreshold || 5)
                      const isOut = stockAtStore <= 0
                      const inCart = cart.find(i => i.product.id === product.id)
                      const isJustAdded = justAddedId === product.id

                      return (
                        <tr
                          key={product.id}
                          onClick={() => !isOut && !inCart && handleAddToCart(product)}
                          className={`transition-all touch-manipulation ${
                            isOut
                              ? 'bg-subtle opacity-60 cursor-not-allowed'
                              : isJustAdded
                              ? 'bg-status-success-bg ring-2 ring-accent/20'
                              : inCart
                              ? 'bg-status-success-bg hover:bg-status-success-bg'
                              : 'hover:bg-subtle cursor-pointer'
                          }`}
                        >
                          {/* Item Name, Code & Unit */}
                          <td className="py-2.5 pl-3 pr-1 sm:px-4 align-middle">
                            <div className="flex flex-col min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-ink-primary text-xs sm:text-sm leading-snug break-words">
                                  {product.name}
                                </span>
                                {isJustAdded && (
                                  <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-black bg-primary text-primary-foreground animate-in zoom-in-50 duration-150">
                                    Added
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 text-[10px] text-ink-muted mt-0.5 flex-wrap leading-tight">
                                {product.code && (
                                  <span className="font-mono tabular-nums font-bold text-[9px] px-1.5 py-0.5 bg-subtle text-ink-secondary rounded border border-border shrink-0">
                                    {formatProductCode(product.code)}
                                  </span>
                                )}
                                <span className="font-medium text-ink-secondary shrink-0">{product.unit || 'Pc'}</span>
                                {product.category && (
                                  <span className="md:hidden text-ink-secondary shrink-0">
                                    &bull; {product.category}
                                  </span>
                                )}
                                {commissionsEnabled && (
                                  <span className="hidden sm:inline shrink-0">&bull; Comm: {getProductCommissionRate(product)}%</span>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* Category (Visible on tablet & desktop) */}
                          <td className="py-2.5 px-3 hidden md:table-cell align-middle">
                            <span className="inline-block px-2 py-0.5 rounded-lg bg-subtle text-ink-secondary text-xs font-semibold break-words">
                              {product.category || 'General'}
                            </span>
                            {commissionsEnabled && (
                              <span className="block text-[10px] text-ink-muted mt-0.5">
                                Comm: {getProductCommissionRate(product)}%
                              </span>
                            )}
                          </td>

                          {/* Stock & Quick Eye Button */}
                          <td className="py-2.5 px-0.5 sm:px-1.5 text-center align-middle">
                            <div className="inline-flex flex-col items-center justify-center">
                              <div className="flex items-center justify-center gap-0.5">
                                <span className={`font-black text-xs sm:text-sm ${isOut ? 'text-status-danger-text' : isLow ? 'text-status-warning-text' : 'text-ink-primary'}`}>
                                  {stockAtStore}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => handleInspectStock(e, product)}
                                  title="Check branches stock"
                                  className="p-0.5 rounded text-ink-muted hover:text-status-success-text hover:bg-subtle transition-colors cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                              </div>
                              <span className={`text-[9px] font-bold leading-none ${isOut ? 'text-status-danger-text' : isLow ? 'text-status-warning-text' : 'text-status-success-text'}`}>
                                {isOut ? 'Out' : isLow ? 'Low' : 'In Store'}
                              </span>
                            </div>
                          </td>

                          {/* Price */}
                          <td className="py-2.5 px-1 sm:px-2 text-right sm:text-left align-middle">
                            <div className="flex flex-col items-end sm:items-start leading-tight">
                              <span className="font-black text-status-success-text text-xs sm:text-sm leading-tight tabular-nums break-words">
                                {formatCurrency(product.sellingPrice)}
                              </span>
                            </div>
                          </td>

                          {/* Action / Stepper or Add Button */}
                          <td className="py-2.5 px-1 sm:px-2 text-center align-middle">
                            {isOut ? (
                              <span className="inline-block text-[10px] font-bold text-ink-muted bg-subtle px-1.5 py-0.5 rounded-md">
                                Out
                              </span>
                            ) : inCart ? (
                              /* Interactive Stepper when in cart */
                              <div
                                className="inline-flex items-center rounded-lg bg-status-success-bg border border-border p-0.5 shadow-xs mx-auto shrink-0"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleUpdateQuantityDelta(product.id, -1)
                                  }}
                                  className="w-5 h-5 sm:w-6 sm:h-6 rounded-md bg-surface border border-border flex items-center justify-center text-ink-secondary hover:bg-status-danger-bg hover:text-status-danger-text hover:border-border active:scale-90 transition-all cursor-pointer shrink-0"
                                  title={inCart.quantity === 1 ? "Remove from cart" : "Decrease quantity"}
                                >
                                  {inCart.quantity === 1 ? (
                                    <Trash2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-status-danger-text" />
                                  ) : (
                                    <Minus className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-ink-secondary" />
                                  )}
                                </button>

                                <span className="w-4 sm:w-5 text-center font-black text-[11px] sm:text-xs text-status-success-text select-none shrink-0 px-0.5">
                                  {inCart.quantity}
                                </span>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleUpdateQuantityDelta(product.id, 1)
                                  }}
                                  disabled={inCart.quantity >= stockAtStore}
                                  className="w-5 h-5 sm:w-6 sm:h-6 rounded-md bg-primary flex items-center justify-center text-primary-foreground hover:bg-primary active:scale-90 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-xs shrink-0"
                                  title="Increase quantity"
                                >
                                  <Plus className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-white" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleAddToCart(product)
                                }}
                                className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center transition-all active:scale-90 cursor-pointer shadow-xs mx-auto shrink-0 ${
                                  isJustAdded
                                    ? 'bg-primary text-primary-foreground scale-110 shadow-emerald-500/30'
                                    : 'bg-primary hover:bg-primary text-primary-foreground'
                                }`}
                                title="Add to cart"
                              >
                                {isJustAdded ? (
                                  <Check className="w-4 h-4 text-white animate-in zoom-in-75 duration-200" />
                                ) : (
                                  <Plus className="w-4 h-4" />
                                )}
                              </button>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Right: Desktop Sale Order Cart (Always Visible & Live on Desktop!) */}
        {!isDesktopCartCollapsed && (
          <div className="hidden lg:block lg:col-span-4 sticky top-20">
            <Card className="shadow-sm border-border">
              <CardHeader className="py-3 px-4 border-b border-border">
                <CardTitle className="text-sm font-bold text-ink-primary flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    <ShoppingCart className="w-4 h-4 text-status-success-text" />
                    <span>Sale Order ({totalItemsCount})</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {cart.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Clear all items from active cart?')) {
                            setCart([])
                          }
                        }}
                        className="text-xs text-status-danger-text hover:text-status-danger-text font-semibold px-2 py-0.5 rounded hover:bg-status-danger-bg cursor-pointer transition-colors"
                        title="Clear all items from cart"
                      >
                        Clear
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsDesktopCartCollapsed(true)}
                      className="p-1 rounded-lg text-ink-muted hover:text-ink-secondary hover:bg-subtle transition-colors cursor-pointer"
                      title="Collapse cart to maximize catalog"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4">
                {renderCheckoutForm()}
              </CardContent>
            </Card>
          </div>
        )}

      </div>

      {/* Floating Bottom Cart Bar for Mobile Viewports (Floats above bottom nav when items > 0) */}
      {totalItemsCount > 0 && (
        <div className="lg:hidden fixed bottom-16 left-3 right-3 z-30 animate-in slide-in-from-bottom-2 duration-150">
          <button
            type="button"
            onClick={() => setIsMobileCartOpen(true)}
            className="w-full flex items-center justify-between px-4 py-3 bg-primary backdrop-blur-md text-primary-foreground rounded-2xl touch-manipulation active:scale-[0.98] shadow-xl border border-border cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <div className="relative flex items-center justify-center w-8 h-8 rounded-xl bg-primary/20 text-status-success-text">
                <ShoppingCart className="w-4 h-4" />
                <span className="absolute -top-1 -right-1 px-1.5 py-0.2 text-[9px] font-extrabold bg-primary text-ink-primary rounded-full">
                  {totalItemsCount}
                </span>
              </div>
              <div className="text-left">
                <div className="text-xs font-bold leading-tight">Review Order ({totalItemsCount})</div>
                <div className="text-[10px] text-ink-muted">Tap to checkout &bull; {paymentMethod}</div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm font-black text-status-success-text">{formatCurrency(totalAmount)}</div>
              {totalCommission > 0 && (
                <div className="text-[10px] text-status-success-text font-medium">+{formatCurrency(totalCommission)} comm.</div>
              )}
            </div>
          </button>
        </div>
      )}

      {/* Mobile Checkout Slide-Up Sheet */}
      {isMobileCartOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex items-end bg-[var(--backdrop)] backdrop-blur-sm animate-in fade-in duration-150">
          <div
            className="fixed inset-0"
            onClick={() => setIsMobileCartOpen(false)}
            aria-hidden="true"
          />
          <div className="relative bg-surface rounded-t-3xl shadow-2xl border-t border-border w-full p-5 max-h-[85vh] overflow-y-auto z-10 animate-in slide-in-from-bottom duration-200">
            <div className="w-12 h-1 bg-slate-300 rounded-full mx-auto mb-3" />

            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div>
                <h3 className="text-base font-bold text-ink-primary">Current Sale Order</h3>
                <p className="text-xs text-ink-secondary">{totalItemsCount} items selected</p>
              </div>
              <button
                onClick={() => setIsMobileCartOpen(false)}
                className="p-2 rounded-xl text-ink-muted hover:text-ink-secondary hover:bg-subtle touch-manipulation cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4">
              {renderCheckoutForm()}
            </div>
          </div>
        </div>
      )}

      {/* Multi-Store Stock Visibility Modal (Accessible to all Salespersons) */}
      {isMultiStoreModalOpen && (
        <Modal
          isOpen={isMultiStoreModalOpen}
          onClose={() => {
            setIsMultiStoreModalOpen(false)
            setInspectSearchQuery('')
          }}
          title="Branch Stock Availability"
        >
          <div className="space-y-3.5 text-xs">
            {/* Search Input for Selecting Product */}
            <div>
              <label className="block text-ink-secondary font-bold mb-1.5 text-xs">
                Search Product to Check Stock:
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-ink-muted absolute left-3 top-3" />
                <input
                  type="text"
                  placeholder="Type product name, code (e.g. SP-001)..."
                  value={inspectSearchQuery}
                  onChange={(e) => setInspectSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-8 py-2.5 bg-subtle border border-border rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-accent/30 focus:bg-surface min-h-[42px]"
                  autoFocus
                />
                {inspectSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setInspectSearchQuery('')}
                    className="absolute right-2.5 top-2.5 text-ink-muted hover:text-ink-secondary p-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Matching Products Search Results List for Selection */}
            <div>
              <div className="flex items-center justify-between mb-1 px-0.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-ink-secondary">
                  {inspectSearchQuery ? `Search Results (${inspectFilteredProducts.length})` : 'Select Product from Catalog'}
                </span>
                {inspectProduct && (
                  <span className="text-[11px] font-semibold text-status-success-text">
                    Selected: {inspectProduct.name}
                  </span>
                )}
              </div>

              <div className="max-h-40 overflow-y-auto space-y-1 p-1 bg-subtle rounded-xl border border-border no-scrollbar">
                {inspectFilteredProducts.length === 0 ? (
                  <div className="p-4 text-center text-ink-muted text-xs">
                    No products found matching &ldquo;{inspectSearchQuery}&rdquo;
                  </div>
                ) : (
                  inspectFilteredProducts.map((p) => {
                    const isSelected = inspectProduct?.id === p.id
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setInspectProduct(p)}
                        className={`w-full px-2.5 py-2 rounded-lg text-left flex items-center justify-between transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-primary text-primary-foreground shadow-xs'
                            : 'bg-surface hover:bg-subtle text-ink-primary border border-border'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0 pr-2">
                          <span className="font-bold text-xs truncate">{p.name}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`text-xs font-black tabular-nums ${isSelected ? 'text-status-success-text' : 'text-status-success-text'}`}>
                            {formatCurrency(p.sellingPrice)}
                          </span>
                          {isSelected && (
                            <CheckCircle className="w-3.5 h-3.5 text-status-success-text shrink-0" />
                          )}
                        </div>
                      </button>
                    )
                  })
                )}
              </div>
            </div>

            {/* Currently Inspected Product & Stock Across All Locations */}
            {inspectProduct && (
              <div className="space-y-2 pt-2 border-t border-border">
                <div className="flex items-center justify-between px-0.5">
                  <p className="text-xs font-bold text-ink-primary">
                    Stock across all locations:
                  </p>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-black text-status-success-text tabular-nums">
                      {formatCurrency(inspectProduct.sellingPrice)}
                    </span>
                  </div>
                </div>
                
                {/* Central Warehouse */}
                {(warehouses || []).map(wh => {
                  const qty = wh?.stock?.[inspectProduct?.id] || 0
                  const isCurrent = wh?.id === activeStore?.id
                  return (
                    <div key={wh.id} className={`p-3 border rounded-xl flex items-center justify-between ${isCurrent ? 'bg-subtle border-border' : 'bg-subtle border-border'}`}>
                      <div>
                        <div className="font-bold text-ink-primary flex items-center gap-1.5">
                          <Warehouse className="w-3.5 h-3.5 text-ink-primary" />
                          <span>{wh.name}</span>
                          {isCurrent && <span className="text-[10px] text-ink-primary font-bold">(Selected)</span>}
                        </div>
                        <div className="text-[10px] text-ink-primary">{wh.location}</div>
                      </div>
                      <Badge variant="purple" className="text-xs font-bold">
                        {qty} in warehouse
                      </Badge>
                    </div>
                  )
                })}

                {/* Retail Stores */}
                {(stores || []).map(store => {
                  const qty = store?.stock?.[inspectProduct?.id] || 0
                  const isCurrent = store?.id === activeStore?.id
                  return (
                    <div key={store.id} className={`p-3 border rounded-xl flex items-center justify-between ${isCurrent ? 'bg-status-success-bg border-border' : 'bg-subtle border-border'}`}>
                      <div>
                        <div className="font-bold text-ink-primary flex items-center gap-1.5">
                          <Store className="w-3.5 h-3.5 text-ink-secondary" />
                          <span>{store.name}</span>
                          {isCurrent && <span className="text-[10px] text-status-success-text font-bold">(Selected)</span>}
                        </div>
                        <div className="text-[10px] text-ink-secondary">{store.location}</div>
                      </div>
                      <Badge variant={qty > 0 ? (isCurrent ? 'success' : 'info') : 'danger'} className="text-xs font-bold">
                        {qty > 0 ? `${qty} in stock` : 'Out of stock'}
                      </Badge>
                    </div>
                  )
                })}
              </div>
            )}

            <div className="pt-2 flex items-center gap-2">
              {inspectProduct && (
                <Button
                  variant="outline"
                  size="md"
                  onClick={() => {
                    handleAddToCart(inspectProduct)
                  }}
                  disabled={(activeStore?.stock?.[inspectProduct?.id] || 0) <= 0}
                  className="flex-1 font-bold min-h-[44px] border-border text-status-success-text hover:bg-status-success-bg cursor-pointer"
                >
                  <Plus className="w-4 h-4 mr-1" />
                  <span>Add to Cart</span>
                </Button>
              )}
              <Button
                variant="primary"
                size="md"
                onClick={() => {
                  setIsMultiStoreModalOpen(false)
                  setInspectSearchQuery('')
                }}
                className="flex-1 font-bold min-h-[44px] cursor-pointer"
              >
                Close Stock View
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Staff Commission & Earnings Modal */}
      <Modal
        isOpen={isCommissionModalOpen}
        onClose={() => setIsCommissionModalOpen(false)}
        title="My Commission & Earnings"
      >
        <div className="space-y-4 text-xs">
          {/* Identity & Current Balance Header Banner */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-subtle to-subtle text-white shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-surface text-white font-black text-sm flex items-center justify-center shrink-0 border border-surface/20">
                  {currentUser?.name ? currentUser.name.slice(0, 2).toUpperCase() : 'SP'}
                </div>
                <div>
                  <h4 className="font-extrabold text-sm text-white leading-tight">
                    {currentUser?.name || 'Sales Representative'}
                  </h4>
                  <p className="text-[11px] text-ink-muted font-mono tabular-nums">
                    {currentUser?.email || 'Active Store Staff'}
                  </p>
                </div>
              </div>
              <Badge variant="info" className="bg-primary/20 text-status-success-text border-emerald-400/30 text-[10px]">
                💰 Sales Staff
              </Badge>
            </div>

            {/* 3 Metric Tiles */}
            <div className="grid grid-cols-3 gap-2 pt-1 border-t border-surface/10 text-center">
              <div className="bg-surface rounded-xl p-2.5 border border-surface/10">
                <span className="block text-[9px] font-bold uppercase tracking-wider text-ink-muted">
                  Pending Payout
                </span>
                <span className="text-base sm:text-lg font-black text-status-success-text mt-0.5 block">
                  {formatCurrency(currentUserCommissionStats?.unsettledAmount || 0)}
                </span>
                <span className="text-[9px] text-ink-muted">
                  {(currentUserCommissionStats?.unsettledAmount || 0) === 0 ? 'No commissions earned yet' : 'Awaiting settlement'}
                </span>
              </div>

              <div className="bg-surface rounded-xl p-2.5 border border-surface/10">
                <span className="block text-[9px] font-bold uppercase tracking-wider text-ink-muted">
                  Settled Paid
                </span>
                <span className="text-base sm:text-lg font-black text-purple-300 mt-0.5 block">
                  {formatCurrency(currentUserCommissionStats?.settledAmount || 0)}
                </span>
                <span className="text-[9px] text-ink-muted">
                  {currentUserCommissionStats?.settlements?.length || 0} payouts
                </span>
              </div>

              <div className="bg-surface rounded-xl p-2.5 border border-surface/10">
                <span className="block text-[9px] font-bold uppercase tracking-wider text-ink-muted">
                  Total Earned
                </span>
                <span className="text-base sm:text-lg font-black text-white mt-0.5 block">
                  {formatCurrency(currentUserCommissionStats?.totalEarned || 0)}
                </span>
                <span className="text-[9px] text-ink-muted">
                  All-time career
                </span>
              </div>
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="flex items-center gap-1.5 p-1 bg-subtle rounded-xl">
            <button
              type="button"
              onClick={() => setCommissionActiveTab('unsettled')}
              className={`flex-1 py-1.5 px-3 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                commissionActiveTab === 'unsettled'
                  ? 'bg-surface text-ink-primary shadow-xs'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              Unsettled Sales ({currentUserCommissionStats?.unsettledSales?.length || 0})
            </button>
            <button
              type="button"
              onClick={() => setCommissionActiveTab('settled')}
              className={`flex-1 py-1.5 px-3 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                commissionActiveTab === 'settled'
                  ? 'bg-surface text-ink-primary shadow-xs'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              Payout History ({currentUserCommissionStats?.settlements?.length || 0})
            </button>
          </div>

          {/* Tab 1: Unsettled Sales List */}
          {commissionActiveTab === 'unsettled' && (
            <div className="space-y-2 max-h-[45vh] overflow-y-auto pr-1">
              {(!currentUserCommissionStats?.unsettledSales || currentUserCommissionStats.unsettledSales.length === 0) ? (
                <div className="py-8 text-center space-y-1.5">
                  <Coins className="w-8 h-8 text-ink-muted mx-auto" />
                  <p className="font-bold text-ink-secondary text-xs">No commissions earned yet</p>
                  <p className="text-[11px] text-ink-muted max-w-xs mx-auto">
                    When you record POS sales with commission, your pending earnings accumulate here until settled by the owner.
                  </p>
                </div>
              ) : (
                currentUserCommissionStats.unsettledSales.map((sale) => (
                  <div
                    key={sale.id || sale._id}
                    className="p-3 bg-surface border border-border rounded-xl flex items-center justify-between gap-3 shadow-2xs hover:bg-subtle transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-ink-primary font-mono tabular-nums text-xs">
                          {sale.receiptNumber || sale.invoiceNumber || 'Sale'}
                        </span>
                        <span className="text-[10px] text-ink-muted">
                          &bull; {sale.createdAt ? new Date(sale.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recently'}
                        </span>
                      </div>
                      <div className="text-[11px] text-ink-secondary mt-0.5">
                        Sale Total: {formatCurrency(sale.totalAmount || sale.total || 0)} ({sale.items?.length || 0} items)
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="font-black text-status-success-text text-sm block">
                        +{formatCurrency(sale.commissionTotal || sale.commission || 0)}
                      </span>
                      <span className="text-[9px] font-bold text-status-warning-text bg-status-warning-bg px-1.5 py-0.5 rounded border border-border">
                        Pending Payout
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Tab 2: Settlement History */}
          {commissionActiveTab === 'settled' && (
            <div className="space-y-2 max-h-[45vh] overflow-y-auto pr-1">
              {(!currentUserCommissionStats?.settlements || currentUserCommissionStats.settlements.length === 0) ? (
                <div className="py-8 text-center space-y-1.5">
                  <History className="w-8 h-8 text-ink-muted mx-auto" />
                  <p className="font-bold text-ink-secondary text-xs">No Past Payouts Recorded</p>
                  <p className="text-[11px] text-ink-muted max-w-xs mx-auto">
                    Whenever the business owner settles your accumulated commission, payout receipts will be displayed here.
                  </p>
                </div>
              ) : (
                currentUserCommissionStats.settlements.map((settlement) => (
                  <div
                    key={settlement.id || settlement._id}
                    className="p-3 bg-surface border border-border rounded-xl space-y-1.5 shadow-2xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-extrabold text-ink-primary text-xs">
                          Payout Received: <span className="text-status-success-text">{formatCurrency(settlement.amount || 0)}</span>
                        </div>
                        <div className="text-[10px] text-ink-muted mt-0.5">
                          {settlement.createdAt ? new Date(settlement.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Recently'}
                        </div>
                      </div>
                      <Badge variant="purple" className="text-[10px] font-bold">
                        {settlement.paymentMethod || 'Cash'}
                      </Badge>
                    </div>

                    <div className="text-[11px] text-ink-secondary pt-1 border-t border-border flex flex-wrap items-center justify-between gap-1">
                      <span>
                        Settled by: <strong className="text-ink-secondary">{settlement.settledByUserName || 'Owner'}</strong>
                      </span>
                      {settlement.reference && (
                        <span className="font-mono tabular-nums text-[10px] bg-subtle px-1.5 py-0.5 rounded text-ink-secondary">
                          Ref: {settlement.reference}
                        </span>
                      )}
                    </div>
                    {settlement.notes && (
                      <p className="text-[10px] text-ink-muted italic">
                        &ldquo;{settlement.notes}&rdquo;
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <Button
              variant="outline"
              size="md"
              onClick={() => setIsCommissionModalOpen(false)}
              className="w-full sm:w-auto font-bold"
            >
              Close
            </Button>
          </div>
        </div>
      </Modal>

    </div>
  )
}
