import React, { useState, useMemo, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Store,
  Calendar,
  Banknote,
  Boxes,
  Layers,
  AlertTriangle,
  AlertCircle,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  ExternalLink,
  Plus,
  X,
  Check,
  CheckCircle2,
  Package,
  Edit3,
  Tag,
  Coins,
  ShieldAlert,
  ArrowUpRight,
  Receipt,
  LayoutDashboard,
  Trash2,
  Loader2,
  ArrowDownToLine,
  Search,
  Building2
} from 'lucide-react'
import { useTenant } from '../context/TenantContext'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { formatCurrency } from '../lib/utils'
import './DashboardPage.css'

export function DashboardPage() {
  const navigate = useNavigate()
  const {
    products = [],
    stores = [],
    warehouses = [],
    sales = [],
    commissionSettlements = [],
    expenses = [],
    restocks = [],
    pendingCostBatches = [],
    addExpense,
    deleteExpense,
    recordRestock,
    deleteRestock,
    activeOrg,
    tenantName,
    updateProduct,
    enterpriseSettings
  } = useTenant()
  const { currentUser } = useAuth()
  const { toast } = useToast()

  // ─── Modal States ───
  const [activeModal, setActiveModal] = useState(null) // 'stock' | 'sales' | 'date' | 'expense' | 'expenseList' | 'setPriceList' | 'restockList' | 'addRestock'
  const [dateTarget, setDateTarget] = useState('sales') // 'sales' | 'profit' | 'restock'

  // ─── Purchase Price Management States ───
  const [priceSearchQuery, setPriceSearchQuery] = useState('')
  const [priceInputs, setPriceInputs] = useState({})
  const [savingPriceIds, setSavingPriceIds] = useState({})
  const [isSavingAllPrices, setIsSavingAllPrices] = useState(false)
  const [showExitPriceConfirm, setShowExitPriceConfirm] = useState(false)
  const [showPricePrompt, setShowPricePrompt] = useState(false)
  const [dontShowAgainChecked, setDontShowAgainChecked] = useState(false)

  // ─── Filter States ───
  const [salesRange, setSalesRange] = useState('weekly') // 'weekly' | 'daily' | 'monthly' | 'custom'
  const [profitRange, setProfitRange] = useState('gross') // 'gross' | 'lastMonth' | 'thisMonth' | 'custom'
  const [restockRange, setRestockRange] = useState('weekly') // 'weekly' | 'daily' | 'custom'
  const [customStartDate, setCustomStartDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 6)
    return d.toISOString().split('T')[0]
  })
  const [customEndDate, setCustomEndDate] = useState(() => new Date().toISOString().split('T')[0])
  const [customSalesLabel, setCustomSalesLabel] = useState('')
  const [customProfitLabel, setCustomProfitLabel] = useState('')

  // ─── Restock Filters & Custom Range State ───
  const [customRestockStartDate, setCustomRestockStartDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 6)
    return d.toISOString().split('T')[0]
  })
  const [customRestockEndDate, setCustomRestockEndDate] = useState(() => new Date().toISOString().split('T')[0])
  const [customRestockLabel, setCustomRestockLabel] = useState('')
  const [restockSearchQuery, setRestockSearchQuery] = useState('')
  const [restockLocationFilter, setRestockLocationFilter] = useState('ALL')

  // ─── Quick Add Restock Form State ───
  const [newRestockProductId, setNewRestockProductId] = useState('')
  const [newRestockQty, setNewRestockQty] = useState('10')
  const [newRestockDestId, setNewRestockDestId] = useState('')
  const [newRestockDestType, setNewRestockDestType] = useState('store')
  const [newRestockCost, setNewRestockCost] = useState('')
  const [newRestockSelling, setNewRestockSelling] = useState('')
  const [newRestockSupplier, setNewRestockSupplier] = useState('')
  const [newRestockPayment, setNewRestockPayment] = useState('Cash')
  const [newRestockNotes, setNewRestockNotes] = useState('')
  const [newRestockDate, setNewRestockDate] = useState(() => new Date().toISOString().split('T')[0])
  const [isSavingRestock, setIsSavingRestock] = useState(false)

  // ─── Real-Time Expense Form State ───
  const [newExpenseCat, setNewExpenseCat] = useState('Utilities')
  const [newExpenseAmount, setNewExpenseAmount] = useState('')
  const [newExpenseNote, setNewExpenseNote] = useState('')
  const [newExpenseDate, setNewExpenseDate] = useState(() => new Date().toISOString().split('T')[0])
  const [isSavingExpense, setIsSavingExpense] = useState(false)

  const currentDateLong = useMemo(() => {
    return new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    })
  }, [])

  const currentMonthYear = useMemo(() => {
    return new Date().toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric'
    })
  }, [])

  // ─── Real Inventory & Stock Calculations ───
  const {
    totalStockUnits,
    totalInventoryValue,
    storesInventoryValue,
    warehousesInventoryValue,
    categories,
    categoryBreakdown,
    lowStockItems,
    itemsNeedingPrice,
    validPriceCount,
    validPricePct,
    healthyStockPct
  } = useMemo(() => {
    let units = 0
    let value = 0
    let storeVal = 0
    let whVal = 0
    const catMap = {}
    const lowStock = []
    const missingPrice = []

    products.forEach((p) => {
      // Total store + warehouse stock
      let sStock = 0
      let wStock = 0
      stores.forEach((s) => {
        sStock += Number(s.stock?.[p.id] || 0)
      })
      warehouses.forEach((w) => {
        wStock += Number(w.stock?.[p.id] || 0)
      })
      const pStock = sStock + wStock

      units += pStock

      // Total inventory value = sum of (stock qty * purchase price / costPrice) across stores & warehouses
      const costPrice = Number(p.costPrice || 0)
      storeVal += sStock * costPrice
      whVal += wStock * costPrice
      value += pStock * costPrice

      // Category count & distribution
      const cat = p.category || 'General'
      catMap[cat] = (catMap[cat] || 0) + (pStock > 0 ? pStock : 1)

      // Low stock check
      const minStock = Number(p.minStock ?? p.minStockThreshold ?? enterpriseSettings?.defaultLowStockThreshold ?? 5)
      if (pStock <= minStock) {
        lowStock.push({ ...p, stock: pStock })
      }

      // Valid purchase price check (must be >= 1.00)
      if (costPrice < 1) {
        missingPrice.push({ ...p, currentCost: costPrice, stock: pStock })
      }
    })

    const totalCats = Object.keys(catMap)
    const validCount = products.length - missingPrice.length
    const validPct = products.length > 0 ? Math.round((validCount / products.length) * 100) : 100
    const healthyPct = products.length > 0 ? Math.round(((products.length - lowStock.length) / products.length) * 100) : 100

    // Compute category percentages for Donut
    const totalCatUnits = Object.values(catMap).reduce((a, b) => a + b, 0) || 1
    const breakdown = totalCats.slice(0, 5).map((catName, idx) => {
      const u = catMap[catName]
      const pct = Math.round((u / totalCatUnits) * 100)
      const colors = ['#059669', '#10b981', '#0d9488', '#0284c7', '#d97706']
      return {
        name: catName,
        units: u,
        pct: pct,
        color: colors[idx % colors.length]
      }
    })

    return {
      totalStockUnits: units,
      totalInventoryValue: value,
      storesInventoryValue: storeVal,
      warehousesInventoryValue: whVal,
      categories: totalCats,
      categoryBreakdown: breakdown,
      lowStockItems: lowStock,
      itemsNeedingPrice: missingPrice,
      validPriceCount: validCount,
      validPricePct: validPct,
      healthyStockPct: healthyPct
    }
  }, [products, stores, warehouses, enterpriseSettings?.defaultLowStockThreshold])

  const categoryConicGradient = useMemo(() => {
    if (!categoryBreakdown || categoryBreakdown.length === 0) {
      return '#059669'
    }
    let acc = 0
    const parts = []
    categoryBreakdown.forEach((c) => {
      const next = Math.min(100, acc + c.pct)
      parts.push(`${c.color} ${acc}% ${next}%`)
      acc = next
    })
    if (acc < 100 && parts.length > 0) {
      parts.push(`${categoryBreakdown[categoryBreakdown.length - 1].color} ${acc}% 100%`)
    }
    return `conic-gradient(from -90deg, ${parts.join(', ')})`
  }, [categoryBreakdown])

  // Product cost map for instant COGS lookup
  const productCostMap = useMemo(() => {
    const map = new Map()
    products.forEach((p) => {
      if (p.id) map.set(p.id, Number(p.costPrice || 0))
      if (p._id) map.set(p._id, Number(p.costPrice || 0))
    })
    return map
  }, [products])

  // Helper to convert date to YYYY-MM-DD in local timezone
  const getLocalDateString = (dateInput) => {
    if (!dateInput) return ''
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput)
    if (isNaN(d.getTime())) return ''
    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }

  // ─── Real Sales Data & Day-By-Day Calculations ───
  const {
    todaySalesTotal,
    todaySalesCount,
    todayGrossProfit,
    weeklySalesTotal,
    weeklySalesCount,
    weeklyGrossProfit,
    monthSalesTotal,
    monthSalesCount,
    monthGrossProfit,
    lastMonthSalesTotal,
    lastMonthGrossProfit,
    prevMonthName,
    weeklyBarsData
  } = useMemo(() => {
    const today = new Date()
    const todayStr = getLocalDateString(today)
    const currentMonth = today.getMonth()
    const currentYear = today.getFullYear()

    const prevMonthDate = new Date(currentYear, currentMonth - 1, 1)
    const prevMonth = prevMonthDate.getMonth()
    const prevYear = prevMonthDate.getFullYear()
    const prevMonthLabel = prevMonthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

    let todayTotal = 0
    let todayCount = 0
    let todayCost = 0

    let weeklyTotal = 0
    let weeklyCount = 0
    let weeklyCost = 0

    let monthTotal = 0
    let monthCount = 0
    let monthCost = 0

    let lastMonthTotal = 0
    let lastMonthCost = 0

    // Setup 7-day tracking (ending today)
    const daysArr = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(today.getDate() - i)
      daysArr.push({
        date: d,
        dayStr: getLocalDateString(d),
        label: d.toLocaleDateString('en-US', { weekday: 'short' }),
        total: 0
      })
    }

    sales.forEach((s) => {
      const saleDate = new Date(s.createdAt || s.timestamp || Date.now())
      const saleDateStr = getLocalDateString(saleDate)
      const saleAmount = Number(s.totalAmount ?? s.total ?? 0)

      // Calculate cost of items in this sale (no 70% fallback guessing)
      let saleCost = 0
      if (Array.isArray(s.items)) {
        s.items.forEach((it) => {
          const qty = Number(it.quantity) || 1
          if (it.costStatus === 'incomplete') return
          if (typeof it.totalCost === 'number' && it.totalCost > 0 && it.costStatus === 'priced') {
            saleCost += it.totalCost
            return
          }
          const knownCost = productCostMap.get(it.productId)
          const unitCost = Number(it.costPrice || 0) > 0 ? Number(it.costPrice) : knownCost && knownCost > 0 ? knownCost : 0
          saleCost += unitCost * qty
        })
      }

      // Today
      if (saleDateStr === todayStr) {
        todayTotal += saleAmount
        todayCost += saleCost
        todayCount += 1
      }

      // This Month
      if (saleDate.getMonth() === currentMonth && saleDate.getFullYear() === currentYear) {
        monthTotal += saleAmount
        monthCost += saleCost
        monthCount += 1
      }

      // Previous Month
      if (saleDate.getMonth() === prevMonth && saleDate.getFullYear() === prevYear) {
        lastMonthTotal += saleAmount
        lastMonthCost += saleCost
      }

      // 7 Days (Weekly)
      const matchDay = daysArr.find((day) => day.dayStr === saleDateStr)
      if (matchDay) {
        matchDay.total += saleAmount
        weeklyTotal += saleAmount
        weeklyCost += saleCost
        weeklyCount += 1
      }
    })

    const finalTodayGross = Math.max(0, todayTotal - todayCost)
    const finalWeeklyGross = Math.max(0, weeklyTotal - weeklyCost)
    const finalMonthGross = Math.max(0, monthTotal - monthCost)
    const finalLastMonthGross = Math.max(0, lastMonthTotal - lastMonthCost)

    // Accurate 7-day bar chart
    const maxBarVal = Math.max(...daysArr.map((d) => d.total), 1)
    const bars = daysArr.map((d, idx) => {
      const heightPct = d.total > 0 ? Math.min(100, Math.max(12, Math.round((d.total / maxBarVal) * 100))) : 6
      return {
        label: d.label,
        value: d.total,
        heightPct: heightPct,
        isToday: idx === 6
      }
    })

    return {
      todaySalesTotal: todayTotal,
      todaySalesCount: todayCount,
      todayGrossProfit: finalTodayGross,
      weeklySalesTotal: weeklyTotal,
      weeklySalesCount: weeklyCount,
      weeklyGrossProfit: finalWeeklyGross,
      monthSalesTotal: monthTotal,
      monthSalesCount: monthCount,
      monthGrossProfit: finalMonthGross,
      lastMonthSalesTotal: lastMonthTotal,
      lastMonthGrossProfit: finalLastMonthGross,
      prevMonthName: prevMonthLabel,
      weeklyBarsData: bars
    }
  }, [sales, productCostMap])

  // Dynamic bar chart data synced to selected salesRange (weekly | daily | monthly | custom)
  const salesChartBars = useMemo(() => {
    const now = new Date()
    const currentYear = now.getFullYear()
    const currentMonth = now.getMonth()
    const todayStr = getLocalDateString(now)

    const buildBars = (buckets) => {
      const maxVal = Math.max(...buckets.map((b) => b.total), 1)
      return buckets.map((b) => ({
        label: b.label,
        value: b.total,
        heightPct: b.total > 0 ? Math.min(100, Math.max(12, Math.round((b.total / maxVal) * 100))) : 6,
        isToday: Boolean(b.isHighlight),
      }))
    }

    if (salesRange === 'daily') {
      // Today's sales grouped into 6 time blocks
      const blocks = [
        { label: '6–9a', min: 0, max: 9, total: 0 },
        { label: '9–12p', min: 9, max: 12, total: 0 },
        { label: '12–3p', min: 12, max: 15, total: 0 },
        { label: '3–6p', min: 15, max: 18, total: 0 },
        { label: '6–9p', min: 18, max: 21, total: 0 },
        { label: '9p+', min: 21, max: 24, total: 0 },
      ]
      const currentHour = now.getHours()
      sales.forEach((s) => {
        const d = new Date(s.createdAt || s.timestamp || Date.now())
        if (getLocalDateString(d) !== todayStr) return
        const h = d.getHours()
        const amt = Number(s.totalAmount ?? s.total ?? 0)
        const blk = blocks.find((b) => h >= b.min && h < b.max)
        if (blk) blk.total += amt
      })
      return buildBars(
        blocks.map((b) => ({
          ...b,
          isHighlight: currentHour >= b.min && currentHour < b.max,
        }))
      )
    }

    if (salesRange === 'monthly') {
      // 12 months of the current year (Jan..Dec), highlighting current month
      const months = Array.from({ length: 12 }, (_, m) => ({
        month: m,
        label: new Date(currentYear, m, 1).toLocaleDateString('en-US', { month: 'short' }),
        total: 0,
        isHighlight: m === currentMonth,
      }))
      sales.forEach((s) => {
        const d = new Date(s.createdAt || s.timestamp || Date.now())
        if (d.getFullYear() === currentYear) {
          months[d.getMonth()].total += Number(s.totalAmount ?? s.total ?? 0)
        }
      })
      return buildBars(months)
    }

    if (salesRange === 'custom') {
      const sDate = new Date(customStartDate)
      const eDate = new Date(customEndDate)
      eDate.setHours(23, 59, 59, 999)
      const spanDays = Math.max(1, Math.ceil((eDate.getTime() - sDate.getTime()) / (1000 * 60 * 60 * 24)))

      if (spanDays > 31) {
        // Group by month across custom range
        const monthMap = new Map()
        sales.forEach((s) => {
          const d = new Date(s.createdAt || s.timestamp || Date.now())
          if (d >= sDate && d <= eDate) {
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
            if (!monthMap.has(key)) {
              monthMap.set(key, {
                label: d.toLocaleDateString('en-US', { month: 'short' }),
                total: 0,
                isHighlight: d.getFullYear() === currentYear && d.getMonth() === currentMonth,
              })
            }
            monthMap.get(key).total += Number(s.totalAmount ?? s.total ?? 0)
          }
        })
        const buckets = Array.from(monthMap.entries())
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([, v]) => v)
        return buckets.length > 0 ? buildBars(buckets) : weeklyBarsData
      }

      // Group by day (up to last 10 days in range so bars stay readable)
      const dayBuckets = []
      const cursor = new Date(sDate)
      while (cursor <= eDate && dayBuckets.length < 14) {
        const key = getLocalDateString(cursor)
        dayBuckets.push({
          key,
          label: cursor.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          total: 0,
          isHighlight: key === todayStr,
        })
        cursor.setDate(cursor.getDate() + 1)
      }
      sales.forEach((s) => {
        const d = new Date(s.createdAt || s.timestamp || Date.now())
        if (d >= sDate && d <= eDate) {
          const key = getLocalDateString(d)
          const match = dayBuckets.find((b) => b.key === key)
          if (match) match.total += Number(s.totalAmount ?? s.total ?? 0)
        }
      })
      return dayBuckets.length > 0 ? buildBars(dayBuckets) : weeklyBarsData
    }

    // Default: weekly (last 7 days)
    return weeklyBarsData
  }, [sales, salesRange, customStartDate, customEndDate, weeklyBarsData])

  // ─── Modal B: Selected Sales Transactions List (Real Store Sales) ───
  const activeModalSalesList = useMemo(() => {
    const now = new Date()
    const todayStr = getLocalDateString(now)
    const currentYear = now.getFullYear()
    const currentMonth = now.getMonth()

    if (salesRange === 'weekly') {
      const weekSales = sales.filter((s) => {
        const d = new Date(s.createdAt || s.timestamp || Date.now())
        const diffMs = now.getTime() - d.getTime()
        const diffDays = diffMs / (1000 * 60 * 60 * 24)
        return diffDays >= -0.2 && diffDays <= 7.2
      })

      if (weekSales.length > 0) {
        return {
          title: "This week's sales detail",
          subtitle: `Last 7 days · ${weekSales.length} transaction${weekSales.length === 1 ? '' : 's'} recorded`,
          list: weekSales,
          isFallback: false
        }
      }

      if (sales.length > 0) {
        const recent = [...sales]
          .sort((a, b) => {
            const tA = new Date(a.createdAt || a.timestamp || 0).getTime()
            const tB = new Date(b.createdAt || b.timestamp || 0).getTime()
            return tB - tA
          })
          .slice(0, 30)

        return {
          title: "Recent store sales detail",
          subtitle: `No sales recorded this week yet · Showing ${recent.length} recent transaction${recent.length === 1 ? '' : 's'} from store history`,
          list: recent,
          isFallback: true
        }
      }

      return {
        title: "This week's sales detail",
        subtitle: `Last 7 days · 0 transactions recorded`,
        list: [],
        isFallback: false
      }
    }

    if (salesRange === 'daily') {
      const todaySales = sales.filter((s) => {
        const d = new Date(s.createdAt || s.timestamp || Date.now())
        return getLocalDateString(d) === todayStr
      })

      if (todaySales.length > 0) {
        return {
          title: "Today's sales detail",
          subtitle: `${currentDateLong} · ${todaySales.length} transaction${todaySales.length === 1 ? '' : 's'} recorded`,
          list: todaySales,
          isFallback: false
        }
      }

      // If 0 sales today, show recent transactions from store history
      if (sales.length > 0) {
        const recent = [...sales]
          .sort((a, b) => {
            const tA = new Date(a.createdAt || a.timestamp || 0).getTime()
            const tB = new Date(b.createdAt || b.timestamp || 0).getTime()
            return tB - tA
          })
          .slice(0, 30)

        return {
          title: "Recent store sales detail",
          subtitle: `No sales recorded today yet · Showing ${recent.length} recent transaction${recent.length === 1 ? '' : 's'} from store history`,
          list: recent,
          isFallback: true
        }
      }

      return {
        title: "Today's sales detail",
        subtitle: `${currentDateLong} · 0 transactions recorded`,
        list: [],
        isFallback: false
      }
    }

    if (salesRange === 'monthly') {
      const monthSales = sales.filter((s) => {
        const d = new Date(s.createdAt || s.timestamp || Date.now())
        return d.getFullYear() === currentYear && d.getMonth() === currentMonth
      })
      const monthName = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      return {
        title: `${monthName} sales detail`,
        subtitle: `${monthSales.length} transaction${monthSales.length === 1 ? '' : 's'} recorded in ${monthName}`,
        list: monthSales,
        isFallback: false
      }
    }

    // Custom
    const sDate = new Date(customStartDate)
    const eDate = new Date(customEndDate)
    eDate.setHours(23, 59, 59, 999)
    const customSales = sales.filter((s) => {
      const d = new Date(s.createdAt || s.timestamp || Date.now())
      return d >= sDate && d <= eDate
    })
    return {
      title: "Custom range sales detail",
      subtitle: `${customSalesLabel || 'Custom period'} · ${customSales.length} transaction${customSales.length === 1 ? '' : 's'} recorded`,
      list: customSales,
      isFallback: false
    }
  }, [sales, salesRange, customStartDate, customEndDate, customSalesLabel, currentDateLong])

  // ─── Current Selected Sales Values ───
  const currentSalesDisplay = useMemo(() => {
    if (salesRange === 'weekly') {
      return {
        value: formatCurrency(weeklySalesTotal),
        sub: `${weeklySalesCount.toLocaleString()} transactions · This Week`
      }
    }
    if (salesRange === 'daily') {
      return {
        value: formatCurrency(todaySalesTotal),
        sub: `${todaySalesCount.toLocaleString()} transactions · Today`
      }
    }
    if (salesRange === 'monthly') {
      const monthName = new Date().toLocaleDateString('en-US', { month: 'long' })
      return {
        value: formatCurrency(monthSalesTotal),
        sub: `${monthSalesCount.toLocaleString()} transactions · ${monthName}`
      }
    }
    const sDate = new Date(customStartDate)
    const eDate = new Date(customEndDate)
    eDate.setHours(23, 59, 59, 999)
    const customSales = sales.filter((s) => {
      const d = new Date(s.createdAt || s.timestamp || Date.now())
      return d >= sDate && d <= eDate
    })
    const total = customSales.reduce((sum, s) => sum + Number(s.totalAmount ?? s.total ?? 0), 0)
    return {
      value: formatCurrency(total),
      sub: `${customSales.length.toLocaleString()} transactions · ${customSalesLabel || 'Custom period'}`
    }
  }, [salesRange, weeklySalesTotal, weeklySalesCount, todaySalesTotal, todaySalesCount, monthSalesTotal, monthSalesCount, sales, customStartDate, customEndDate, customSalesLabel])

  // ─── Real-Time Restocked Items Calculations ───
  const allRestockedItems = useMemo(() => {
    const itemsList = []
    restocks.forEach((r) => {
      const dateStr = r.date || (r.createdAt ? r.createdAt.split('T')[0] : '')
      const createdAt = r.createdAt || r.date || ''
      const destName = r.destinationName || 'Store'
      const destType = r.destinationType || 'store'
      const destId = r.destinationId || ''
      const supplier = r.supplierName || ''
      const paymentMethod = r.paymentMethod || 'Cash'
      const notes = r.notes || ''
      const recordedBy = r.recordedBy || 'Store Owner'
      const restockId = String(r.id || r._id || '');
      const items = Array.isArray(r.items) ? r.items : []
      items.forEach((it, idx) => {
        const qty = Number(it.quantity) || 1
        const cost = Number(it.costPerUnit) || 0
        const selling = Number(it.sellingPrice) || 0
        const totalVal = cost > 0 ? cost * qty : 0

        const prod = products.find((p) => p.id === it.productId || p._id === it.productId)
        const pName = it.productName || prod?.name || 'Stock Item'
        const pCode = it.productCode || prod?.code || ''
        const pCat = it.category || prod?.category || 'General'
        const pUnit = it.unit || prod?.unit || 'Piece'

        itemsList.push({
          uniqueKey: `${restockId}_${it.productId || 'p'}_${idx}`,
          restockId,
          _id: r._id,
          productId: it.productId,
          productName: pName,
          productCode: pCode,
          category: pCat,
          unit: pUnit,
          quantity: qty,
          costPerUnit: cost,
          sellingPrice: selling,
          totalValuation: totalVal,
          destinationName: destName,
          destinationType: destType,
          destinationId: destId,
          supplierName: supplier,
          paymentMethod,
          notes,
          recordedBy,
          date: dateStr,
          createdAt,
          source: r.source || 'restock',
        })
      })
    })

    return itemsList.sort((a, b) => {
      const tA = new Date(a.createdAt || a.date || 0).getTime()
      const tB = new Date(b.createdAt || b.date || 0).getTime()
      return tB - tA
    })
  }, [restocks, products])

  // ─── Today's Restocked Summary for KPI Card ───
  const { todayRestockedUnits, todayRestockedDistinct, todayRestockedItems } = useMemo(() => {
    const todayStr = getLocalDateString(new Date())
    const todayItems = allRestockedItems.filter((item) => {
      const itemDateStr = item.date || getLocalDateString(new Date(item.createdAt))
      return itemDateStr === todayStr
    })
    const units = todayItems.reduce((acc, it) => acc + (Number(it.quantity) || 0), 0)
    const distinct = new Set(todayItems.map((it) => it.productId || it.productName)).size
    return {
      todayRestockedUnits: units,
      todayRestockedDistinct: distinct,
      todayRestockedItems: todayItems,
    }
  }, [allRestockedItems])

  // ─── Weekly Restocked Summary for KPI Card ───
  const { weeklyRestockedUnits, weeklyRestockedDistinct, weeklyRestockedItems } = useMemo(() => {
    const now = new Date()
    const weekItems = allRestockedItems.filter((item) => {
      const itemDate = new Date(item.date || item.createdAt)
      const diffMs = now.getTime() - itemDate.getTime()
      const diffDays = diffMs / (1000 * 60 * 60 * 24)
      return diffDays >= -0.2 && diffDays <= 7.2
    })
    const units = weekItems.reduce((acc, it) => acc + (Number(it.quantity) || 0), 0)
    const distinct = new Set(weekItems.map((it) => it.productId || it.productName)).size
    return {
      weeklyRestockedUnits: units,
      weeklyRestockedDistinct: distinct,
      weeklyRestockedItems: weekItems,
    }
  }, [allRestockedItems])

  // Filtered restocked items based on active range (Daily, Weekly, Custom)
  const filteredRestockedItems = useMemo(() => {
    const now = new Date()
    const todayStr = getLocalDateString(now)

    return allRestockedItems.filter((item) => {
      const itemDate = new Date(item.date || item.createdAt)
      const itemDateStr = item.date || getLocalDateString(itemDate)

      if (restockRange === 'daily') {
        return itemDateStr === todayStr
      }

      if (restockRange === 'weekly') {
        const diffMs = now.getTime() - itemDate.getTime()
        const diffDays = diffMs / (1000 * 60 * 60 * 24)
        return diffDays >= -0.2 && diffDays <= 7.2
      }

      // custom
      const sDate = new Date(customRestockStartDate)
      sDate.setHours(0, 0, 0, 0)
      const eDate = new Date(customRestockEndDate)
      eDate.setHours(23, 59, 59, 999)
      return itemDate >= sDate && itemDate <= eDate
    })
  }, [allRestockedItems, restockRange, customRestockStartDate, customRestockEndDate])

  // Filtered list for restock modal (applies search & destination filters)
  const modalDisplayRestockItems = useMemo(() => {
    let list = filteredRestockedItems

    if (restockLocationFilter !== 'ALL') {
      list = list.filter(
        (it) => it.destinationId === restockLocationFilter || it.destinationName === restockLocationFilter
      )
    }

    if (restockSearchQuery.trim()) {
      const q = restockSearchQuery.toLowerCase().trim()
      list = list.filter(
        (it) =>
          it.productName.toLowerCase().includes(q) ||
          it.productCode.toLowerCase().includes(q) ||
          it.category.toLowerCase().includes(q) ||
          it.destinationName.toLowerCase().includes(q) ||
          (it.supplierName && it.supplierName.toLowerCase().includes(q))
      )
    }

    return list
  }, [filteredRestockedItems, restockLocationFilter, restockSearchQuery])

  // Current display stats for the Dashboard restocked section
  const currentRestockDisplay = useMemo(() => {
    const totalUnits = filteredRestockedItems.reduce((acc, it) => acc + it.quantity, 0)
    const distinctProducts = new Set(filteredRestockedItems.map((it) => it.productId || it.productName)).size
    const totalValuation = filteredRestockedItems.reduce((acc, it) => acc + it.totalValuation, 0)

    let rangeTitle = 'Restocked today'
    let rangeSubtitle = `${currentDateLong} · ${distinctProducts} distinct item${distinctProducts === 1 ? '' : 's'} stocked in`

    if (restockRange === 'weekly') {
      rangeTitle = 'Restocked this week'
      rangeSubtitle = `Last 7 days · ${distinctProducts} distinct item${distinctProducts === 1 ? '' : 's'} stocked in`
    } else if (restockRange === 'custom') {
      rangeTitle = 'Restocked items'
      rangeSubtitle = `${customRestockLabel || 'Custom period'} · ${distinctProducts} distinct item${distinctProducts === 1 ? '' : 's'} stocked in`
    }

    const isFallback = restockRange === 'daily' && filteredRestockedItems.length === 0

    return {
      title: rangeTitle,
      subtitle: rangeSubtitle,
      totalUnits,
      distinctProducts,
      totalValuation,
      items: isFallback ? allRestockedItems.slice(0, 6) : filteredRestockedItems.slice(0, 6),
      totalCount: filteredRestockedItems.length,
      isFallback,
    }
  }, [filteredRestockedItems, restockRange, currentDateLong, customRestockLabel, allRestockedItems])

  // ─── Real-Time Operational Expenses (Convex + Commission Settlements) ───
  const allOperationalExpenses = useMemo(() => {
    const list = []

    // 1. Real-time expenses logged to Convex expenses table
    expenses.forEach((e) => {
      const d = e.date || (e.createdAt ? e.createdAt.split('T')[0] : '')
      list.push({
        id: e._id || e.id,
        _id: e._id,
        category: e.category || 'Other',
        amount: Number(e.amount) || 0,
        note: e.note || '',
        date: d,
        recordedBy: e.recordedBy || 'Store Owner',
        createdAt: e.createdAt || d,
        isSettlement: false
      })
    })

    // 2. Real-time staff commission settlement payouts from Convex
    commissionSettlements.forEach((cs) => {
      const d = cs.createdAt ? cs.createdAt.split('T')[0] : ''
      list.push({
        id: cs._id || cs.id || `cset_${cs.createdAt}`,
        _id: cs._id,
        category: 'Staff commissions',
        amount: Number(cs.amount) || 0,
        note: `Commission payout to ${cs.staffName || 'Staff'} (${cs.salesCount || 0} sales settled)`,
        date: d,
        recordedBy: cs.settledByUserName || 'Owner',
        createdAt: cs.createdAt || d,
        isSettlement: true
      })
    })

    return list.sort((a, b) => {
      const tA = new Date(a.date || a.createdAt || 0).getTime()
      const tB = new Date(b.date || b.createdAt || 0).getTime()
      return tB - tA
    })
  }, [expenses, commissionSettlements])

  // Active period label for expenses
  const expensesPeriodLabel = useMemo(() => {
    if (profitRange === 'thisYear') {
      return `Year ${new Date().getFullYear()}`
    }
    if (profitRange === 'lastMonth') {
      return prevMonthName
    }
    if (profitRange === 'custom') {
      return customProfitLabel || 'Custom period'
    }
    return currentMonthYear
  }, [profitRange, prevMonthName, customProfitLabel, currentMonthYear])

  // Filter expenses matching the active financial view
  const filteredExpenses = useMemo(() => {
    const now = new Date()
    const currentYear = now.getFullYear()
    const currentMonth = now.getMonth()

    const prevMonthDate = new Date(currentYear, currentMonth - 1, 1)
    const prevYear = prevMonthDate.getFullYear()
    const prevMonth = prevMonthDate.getMonth()

    if (profitRange === 'thisYear') {
      return allOperationalExpenses.filter((e) => {
        const d = new Date(e.date || e.createdAt)
        return !isNaN(d.getTime()) && d.getFullYear() === currentYear
      })
    }

    if (profitRange === 'lastMonth') {
      return allOperationalExpenses.filter((e) => {
        const d = new Date(e.date || e.createdAt)
        return !isNaN(d.getTime()) && d.getFullYear() === prevYear && d.getMonth() === prevMonth
      })
    }

    if (profitRange === 'custom') {
      const sDate = new Date(customStartDate)
      const eDate = new Date(customEndDate)
      eDate.setHours(23, 59, 59, 999)
      return allOperationalExpenses.filter((e) => {
        const d = new Date(e.date || e.createdAt)
        return !isNaN(d.getTime()) && d >= sDate && d <= eDate
      })
    }

    // Default (gross / thisMonth): running current month
    return allOperationalExpenses.filter((e) => {
      const d = new Date(e.date || e.createdAt)
      return !isNaN(d.getTime()) && d.getFullYear() === currentYear && d.getMonth() === currentMonth
    })
  }, [allOperationalExpenses, profitRange, customStartDate, customEndDate])

  // ─── Live FIFO Profit & Incomplete Cost Analytics (Aligned to profitRange) ───
  const profitAnalytics = useMemo(() => {
    const now = new Date()
    const currentYear = now.getFullYear()
    const currentMonth = now.getMonth()
    const prevMonthDate = new Date(currentYear, currentMonth - 1, 1)
    const prevYear = prevMonthDate.getFullYear()
    const prevMonth = prevMonthDate.getMonth()

    const periodSales = sales.filter((s) => {
      const d = new Date(s.createdAt || s.timestamp || Date.now())
      if (isNaN(d.getTime())) return false
      if (profitRange === 'thisYear') {
        return d.getFullYear() === currentYear
      }
      if (profitRange === 'lastMonth') {
        return d.getFullYear() === prevYear && d.getMonth() === prevMonth
      }
      if (profitRange === 'custom') {
        const sDate = new Date(customStartDate)
        const eDate = new Date(customEndDate)
        eDate.setHours(23, 59, 59, 999)
        return d >= sDate && d <= eDate
      }
      return d.getFullYear() === currentYear && d.getMonth() === currentMonth
    })

    let confirmedRevenue = 0
    let confirmedCogs = 0
    let incompleteItemsCount = 0
    let incompleteRevenue = 0

    periodSales.forEach((s) => {
      if (!Array.isArray(s.items)) return
      s.items.forEach((it) => {
        const qty = Number(it.quantity) || 1
        const lineRevenue = Number(it.subtotal ?? (Number(it.price || it.sellingPrice || 0) * qty))

        if (it.costStatus === 'incomplete') {
          incompleteItemsCount += 1
          incompleteRevenue += lineRevenue
          return
        }

        if (typeof it.totalCost === 'number' && it.totalCost > 0 && it.costStatus === 'priced') {
          confirmedRevenue += lineRevenue
          confirmedCogs += it.totalCost
          return
        }

        const itemCost = Number(it.costPrice || 0)
        const knownCost = itemCost > 0 ? itemCost : (productCostMap.get(it.productId) || 0)
        if (knownCost > 0) {
          confirmedRevenue += lineRevenue
          confirmedCogs += knownCost * qty
        } else {
          incompleteItemsCount += 1
          incompleteRevenue += lineRevenue
        }
      })
    })

    // Exclude 'Inventory restock' from operating expenses so restock cash outflows aren't double-counted with COGS
    const operatingExpenses = filteredExpenses
      .filter((e) => e.category !== 'Inventory restock')
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0)

    const confirmedGrossProfit = confirmedRevenue - confirmedCogs
    const confirmedNetProfit = confirmedGrossProfit - operatingExpenses
    const marginPct = confirmedRevenue > 0 ? Math.round((confirmedNetProfit / confirmedRevenue) * 100) : 0
    const clampedRingPct = Math.max(0, Math.min(100, marginPct))
    const ringCircumference = 251.32
    const ringOffset = ringCircumference - (ringCircumference * clampedRingPct) / 100

    return {
      confirmedRevenue,
      confirmedCogs,
      operatingExpenses,
      confirmedGrossProfit,
      confirmedNetProfit,
      marginPct,
      ringCircumference,
      ringOffset,
      incompleteItemsCount,
      incompleteRevenue,
    }
  }, [sales, filteredExpenses, profitRange, customStartDate, customEndDate, productCostMap])

  // ─── Real-Time Expense Breakdown & Conic Gradient ───
  const { totalExpenses, expenseCategoriesBreakdown, conicGradientStyle } = useMemo(() => {
    const total = filteredExpenses.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0)
    const catTotals = {}
    filteredExpenses.forEach((e) => {
      const cat = e.category || 'Other'
      catTotals[cat] = (catTotals[cat] || 0) + (Number(e.amount) || 0)
    })

    const categoryMap = {
      'Inventory restock': { color: '#059669', class: 'green' },
      'Utilities': { color: '#10b981', class: 'green' },
      'Staff': { color: '#d97706', class: 'amber' },
      'Staff commissions': { color: '#f59e0b', class: 'amber' },
      'Packaging': { color: '#0d9488', class: 'violet' },
      'Rent': { color: '#0284c7', class: 'cyan' },
      'Logistics & Transport': { color: '#6366f1', class: 'pink' },
      'Maintenance': { color: '#64748b', class: 'slate' },
      'Other': { color: '#94a3b8', class: 'slate' }
    }

    const defaultColorPalette = ['#059669', '#10b981', '#0d9488', '#0284c7', '#d97706', '#64748b']

    let currentPct = 0
    const gradientParts = []
    const breakdown = Object.entries(catTotals).map(([cat, amt], idx) => {
      const pct = total > 0 ? (amt / total) * 100 : 0
      const cfg = categoryMap[cat] || {
        color: defaultColorPalette[idx % defaultColorPalette.length],
        class: 'blue'
      }
      gradientParts.push(`${cfg.color} ${currentPct.toFixed(2)}% ${(currentPct + pct).toFixed(2)}%`)
      currentPct += pct
      return {
        name: cat,
        amount: amt,
        pct: Math.round(pct),
        colorClass: cfg.class,
        colorHex: cfg.color
      }
    })

    const gradient = total > 0 && gradientParts.length > 0
      ? `conic-gradient(from -90deg, ${gradientParts.join(', ')})`
      : 'conic-gradient(from -90deg, #e2e8f0 0% 100%)'

    return {
      totalExpenses: total,
      expenseCategoriesBreakdown: breakdown,
      conicGradientStyle: gradient
    }
  }, [filteredExpenses])

  // ─── Profit Display (Coming Soon · 0 Data) ───
  const currentProfitDisplay = useMemo(() => {
    return {
      title: 'Net Profit',
      value: '0.00 ETB',
      sub: 'Automated profit analytics & margin calculation coming soon',
      pct: 0
    }
  }, [])

  // ─── Proactive Prompt for Missing Purchase Prices on Load ───
  useEffect(() => {
    try {
      const snoozeUntil = localStorage.getItem('omestock_snooze_price_notice_until')
      if (snoozeUntil && Date.now() < Number(snoozeUntil)) {
        return
      }
    } catch {}

    if ((itemsNeedingPrice && itemsNeedingPrice.length > 0) || (pendingCostBatches && pendingCostBatches.length > 0)) {
      const timer = setTimeout(() => {
        setShowPricePrompt(true)
      }, 700)
      return () => clearTimeout(timer)
    }
  }, [itemsNeedingPrice?.length, pendingCostBatches?.length])

  const handleDismissPricePrompt = () => {
    setShowPricePrompt(false)
    if (dontShowAgainChecked) {
      try {
        const until = Date.now() + 24 * 60 * 60 * 1000
        localStorage.setItem('omestock_snooze_price_notice_until', String(until))
      } catch {}
    }
  }

  // ─── Purchase Price Modal Handlers & Filtered List ───
  const filteredItemsNeedingPrice = useMemo(() => {
    if (!priceSearchQuery.trim()) return itemsNeedingPrice
    const q = priceSearchQuery.toLowerCase().trim()
    return itemsNeedingPrice.filter(
      (p) =>
        p.name?.toLowerCase().includes(q) ||
        p.code?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q)
    )
  }, [itemsNeedingPrice, priceSearchQuery])

  const enteredPricesCount = useMemo(() => {
    let count = 0
    itemsNeedingPrice.forEach((p) => {
      const val = priceInputs[p.id] ?? priceInputs[p._id]
      if (val !== undefined && val !== '' && !isNaN(parseFloat(val)) && parseFloat(val) >= 1) {
        count++
      }
    })
    return count
  }, [itemsNeedingPrice, priceInputs])

  const handleSaveItemPrice = async (product) => {
    const rawVal = priceInputs[product.id] ?? priceInputs[product._id] ?? ''
    const priceNum = parseFloat(rawVal)
    if (isNaN(priceNum) || priceNum < 1) {
      toast.warning('Invalid Price', `Please enter a valid purchase price for "${product.name}" (minimum 1.00 ETB).`)
      return
    }

    const prodId = product._id || product.id
    try {
      setSavingPriceIds((prev) => ({ ...prev, [prodId]: true }))
      await updateProduct(prodId, { costPrice: priceNum }, currentUser)
      toast.success(
        'Purchase Price Updated',
        `Set cost price of "${product.name}" to ${formatCurrency(priceNum)}.`
      )
      setPriceInputs((prev) => {
        const next = { ...prev }
        delete next[product.id]
        delete next[product._id]
        return next
      })
    } catch (err) {
      console.error(err)
      toast.error('Update Failed', `Failed to save purchase price for "${product.name}". Please try again.`)
    } finally {
      setSavingPriceIds((prev) => ({ ...prev, [prodId]: false }))
    }
  }

  const handleSaveAllEnteredPrices = async () => {
    const itemsToSave = []
    itemsNeedingPrice.forEach((p) => {
      const rawVal = priceInputs[p.id] ?? priceInputs[p._id]
      if (rawVal !== undefined && rawVal !== '') {
        const priceNum = parseFloat(rawVal)
        if (!isNaN(priceNum) && priceNum >= 1) {
          itemsToSave.push({ product: p, costPrice: priceNum })
        }
      }
    })

    if (itemsToSave.length === 0) {
      toast.warning('No Valid Prices', 'Please enter at least one valid purchase price (≥ 1.00 ETB) to save.')
      return
    }

    try {
      setIsSavingAllPrices(true)
      let savedCount = 0
      for (const item of itemsToSave) {
        const prodId = item.product._id || item.product.id
        await updateProduct(prodId, { costPrice: item.costPrice }, currentUser)
        savedCount++
      }
      toast.success(
        'Purchase Prices Saved',
        `Successfully updated cost prices for ${savedCount} product${savedCount === 1 ? '' : 's'}.`
      )
      setPriceInputs({})
    } catch (err) {
      console.error(err)
      toast.error('Save Incomplete', 'Some items failed to update. Please check and try again.')
    } finally {
      setIsSavingAllPrices(false)
    }
  }

  const handleRequestClosePriceModal = () => {
    if (itemsNeedingPrice.length > 0) {
      setShowExitPriceConfirm(true)
    } else {
      setActiveModal(null)
      setShowExitPriceConfirm(false)
    }
  }

  const handleConfirmExitPriceModal = () => {
    setShowExitPriceConfirm(false)
    setActiveModal(null)
  }

  // Close modals on Escape key with safety check for incomplete prices
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (showExitPriceConfirm) {
          setShowExitPriceConfirm(false)
        } else if (activeModal === 'setPriceList') {
          handleRequestClosePriceModal()
        } else {
          setActiveModal(null)
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeModal, showExitPriceConfirm, itemsNeedingPrice])

  // ─── Real-Time Add Expense Handler (Convex Mutation) ───
  const handleAddExpense = async (e) => {
    e.preventDefault()
    const amountNum = parseFloat(newExpenseAmount)
    if (!newExpenseAmount || isNaN(amountNum) || amountNum <= 0) {
      toast.warning('Invalid Amount', 'Please provide a valid expense amount greater than 0.')
      return
    }

    try {
      setIsSavingExpense(true)
      await addExpense({
        category: newExpenseCat,
        amount: amountNum,
        note: newExpenseNote.trim(),
        date: newExpenseDate || new Date().toISOString().split('T')[0]
      })
      toast.success('Expense Recorded', `${formatCurrency(amountNum)} added to ${newExpenseCat} in real time.`)
      setActiveModal(null)
      setNewExpenseAmount('')
      setNewExpenseNote('')
    } catch (err) {
      console.error(err)
      toast.error('Record Failed', err.message || 'Failed to record expense. Please try again.')
    } finally {
      setIsSavingExpense(false)
    }
  }

  // ─── Real-Time Delete Expense Handler (Convex Mutation) ───
  const handleDeleteExpense = async (exp) => {
    if (exp.isSettlement) {
      toast.info('Staff Settlement', 'Staff commission payouts are settled and managed from the Staff page.')
      return
    }
    if (!window.confirm(`Delete expense "${exp.category}: ${formatCurrency(exp.amount)}"?`)) return
    try {
      await deleteExpense(exp._id || exp.id)
      toast.success('Expense Deleted', 'Expense removed successfully.')
    } catch (err) {
      console.error(err)
      toast.error('Delete Failed', err.message || 'Could not delete expense.')
    }
  }

  // ─── Real-Time Record Restock Handler (Convex Mutation) ───
  const handleRecordRestockSubmit = async (e) => {
    e.preventDefault()
    if (!newRestockProductId) {
      toast.warning('Product Required', 'Please select a product to restock.')
      return
    }
    const qty = parseFloat(newRestockQty)
    if (!qty || qty <= 0) {
      toast.warning('Invalid Quantity', 'Please enter a quantity greater than 0.')
      return
    }

    const prod = products.find((p) => p.id === newRestockProductId || p._id === newRestockProductId)
    if (!prod) {
      toast.error('Product Error', 'Selected product was not found.')
      return
    }

    const destType = newRestockDestType
    const effectiveDestId = newRestockDestId || (destType === 'warehouse' ? warehouses[0]?.id : stores[0]?.id)
    const destObj = destType === 'warehouse'
      ? warehouses.find((w) => w.id === effectiveDestId)
      : stores.find((s) => s.id === effectiveDestId)
    const effectiveDestName = destObj?.name || (destType === 'warehouse' ? 'Warehouse' : 'Store')

    setIsSavingRestock(true)
    try {
      await recordRestock({
        destinationType: destType,
        destinationId: effectiveDestId,
        destinationName: effectiveDestName,
        items: [
          {
            productId: prod.id || prod._id,
            productName: prod.name,
            productCode: prod.code || undefined,
            category: prod.category || 'General',
            quantity: qty,
            costPerUnit: newRestockCost !== '' ? parseFloat(newRestockCost) : 0,
            sellingPrice: newRestockSelling !== '' ? parseFloat(newRestockSelling) : (prod.sellingPrice || 0),
            unit: prod.unit || 'Piece',
          },
        ],
        paymentMethod: newRestockPayment,
        supplierName: newRestockSupplier.trim() || undefined,
        notes: newRestockNotes.trim() || undefined,
        date: newRestockDate || new Date().toISOString().split('T')[0],
      })

      toast.success(
        'Stock Intake Recorded',
        `Successfully stocked in +${qty} ${prod.unit || 'units'} of "${prod.name}" to ${effectiveDestName}.`
      )
      setActiveModal(null)
      setNewRestockProductId('')
      setNewRestockQty('10')
      setNewRestockCost('')
      setNewRestockSelling('')
      setNewRestockSupplier('')
      setNewRestockNotes('')
    } catch (err) {
      console.error('Failed to record restock:', err)
      toast.error('Record Failed', err.message || 'Could not record restock.')
    } finally {
      setIsSavingRestock(false)
    }
  }

  // ─── Real-Time Delete Restock Handler (Convex Mutation) ───
  const handleDeleteRestock = async (restockId) => {
    if (!window.confirm('Are you sure you want to delete this restock record?')) return
    try {
      await deleteRestock(restockId)
      toast.success('Record Deleted', 'Restock record removed successfully.')
    } catch (err) {
      console.error('Delete restock failed:', err)
      toast.error('Delete Failed', err.message || 'Could not delete restock record.')
    }
  }

  // ─── Apply Custom Date Range Handler ───
  const handleApplyDateRange = () => {
    const s = new Date(customStartDate)
    const e = new Date(customEndDate)
    if (!customStartDate || !customEndDate || isNaN(s) || isNaN(e) || e < s) {
      toast.warning('Invalid Date Range', 'End date must be on or after start date.')
      return
    }

    const fmtShort = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    const label = `${fmtShort(s)} – ${fmtShort(e)}`

    if (dateTarget === 'sales') {
      setSalesRange('custom')
      setCustomSalesLabel(label)
      toast.info('Sales Filter Applied', `Showing sales for ${label}.`)
    } else if (dateTarget === 'profit') {
      setProfitRange('custom')
      setCustomProfitLabel(label)
      toast.info('Profit Filter Applied', `Showing profit calculation for ${label}.`)
    } else if (dateTarget === 'restock') {
      setRestockRange('custom')
      setCustomRestockStartDate(customStartDate)
      setCustomRestockEndDate(customEndDate)
      setCustomRestockLabel(label)
      toast.info('Restock Filter Applied', `Showing restocked items for ${label}.`)
      setActiveModal('restockList')
      return
    }
    setActiveModal(null)
  }

  return (
    <div className="dashboard-page">

      {/* ================= TOP FOCUS: INVENTORY VALUE & PROFIT ================= */}
      <section className="focus-grid">

        {/* 1. Total Inventory Value (Main Focus Left) */}
        <article
          className="card focus-card kpi-clickable"
          role="button"
          tabIndex={0}
          onClick={() => setActiveModal('stock')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              setActiveModal('stock')
            }
          }}
          aria-label="Open inventory stock details"
        >
          <div className="kpi-head">
            <span className="kpi-label">Total inventory value</span>
            <span className="icon-badge green">
              <Banknote className="w-4 h-4" />
            </span>
          </div>
          <div>
            <div className="focus-value tabular-nums">
              {formatCurrency(totalInventoryValue)}
            </div>
            <div className="kpi-sub mt-2 tabular-nums">
              <span className="trend up">
                <TrendingUp className="w-3 h-3" /> Live
              </span>
              <span>
                Stores: <strong className="text-ink-primary">{formatCurrency(storesInventoryValue)}</strong>
              </span>
              <span>&bull;</span>
              <span>
                Warehouse: <strong className="text-ink-primary">{formatCurrency(warehousesInventoryValue)}</strong>
              </span>
            </div>
          </div>
          <svg className="sparkline" viewBox="0 0 260 64" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--status-success-text)" stopOpacity="0.30" />
                <stop offset="100%" stopColor="var(--status-success-text)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M0,46 L26,40 L52,44 L78,31 L104,35 L130,23 L156,27 L182,16 L208,21 L234,10 L260,7 L260,64 L0,64 Z"
              fill="url(#sparkFill)"
            />
            <path
              d="M0,46 L26,40 L52,44 L78,31 L104,35 L130,23 L156,27 L182,16 L208,21 L234,10 L260,7"
              fill="none"
              stroke="var(--status-success-text)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <div className="kpi-foot">
            <div className="flex items-center gap-1.5">
              <Boxes className="w-3.5 h-3.5 text-ink-muted" />
              <span>
                {products.length.toLocaleString()} items &bull; {categories.length} categories
              </span>
            </div>
            <ArrowRight className="w-3.5 h-3.5 text-status-success-text" />
          </div>
        </article>

        {/* 2. Confirmed Net Profit (Main Focus Right) */}
        <article className="card focus-card">
          <div className="kpi-head flex-wrap gap-2">
            <div>
              <span className="kpi-label">Net profit</span>
              <p className="text-xs text-ink-muted mt-0.5">{expensesPeriodLabel}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="pills sm" role="tablist" aria-label="Profit period">
                <button
                  type="button"
                  className={`pill ${profitRange === 'gross' || profitRange === 'thisMonth' ? 'active' : ''}`}
                  onClick={() => setProfitRange('gross')}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  className={`pill ${profitRange === 'lastMonth' ? 'active' : ''}`}
                  onClick={() => setProfitRange('lastMonth')}
                >
                  Last Mo
                </button>
                <button
                  type="button"
                  className={`pill ${profitRange === 'thisYear' ? 'active' : ''}`}
                  onClick={() => setProfitRange('thisYear')}
                >
                  Yearly
                </button>
                <button
                  type="button"
                  className={`pill ${profitRange === 'custom' ? 'active' : ''}`}
                  onClick={() => {
                    setDateTarget('profit')
                    setActiveModal('date')
                  }}
                >
                  Custom
                </button>
              </div>
            </div>
          </div>

          <div className="kpi-body items-center">
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="focus-value tabular-nums">
                {formatCurrency(profitAnalytics.confirmedNetProfit)}
              </div>
              <div className="kpi-sub mt-2 tabular-nums">
                <span>
                  Gross: <strong className="text-ink-primary">{formatCurrency(profitAnalytics.confirmedGrossProfit)}</strong>
                </span>
                <span>&bull;</span>
                <span>
                  OpEx: <strong className="text-ink-primary">{formatCurrency(profitAnalytics.operatingExpenses)}</strong>
                </span>
              </div>
              {(profitAnalytics.incompleteItemsCount > 0 || pendingCostBatches.length > 0) && (
                <div className="mt-2.5">
                  <button
                    type="button"
                    onClick={() => navigate('/batch-pricing')}
                    className="badge warn cursor-pointer hover:opacity-90"
                  >
                    <AlertTriangle className="w-3 h-3" />
                    {pendingCostBatches.length > 0
                      ? `${pendingCostBatches.length} batch${pendingCostBatches.length === 1 ? '' : 'es'} need price`
                      : `${profitAnalytics.incompleteItemsCount} sold item${profitAnalytics.incompleteItemsCount === 1 ? '' : 's'} unpriced`}
                  </button>
                </div>
              )}
            </div>
            <div className="ring-wrap r116 shrink-0">
              <svg viewBox="0 0 100 100">
                <circle className="ring-track" cx="50" cy="50" r="40" />
                <circle
                  className={`ring-progress ${profitAnalytics.confirmedNetProfit >= 0 ? 'green' : 'red'}`}
                  cx="50"
                  cy="50"
                  r="40"
                  style={{
                    strokeDasharray: profitAnalytics.ringCircumference,
                    strokeDashoffset: profitAnalytics.ringOffset
                  }}
                />
              </svg>
              <div className="ring-center">
                <strong className="tabular-nums">{profitAnalytics.marginPct}%</strong>
                <span>margin</span>
              </div>
            </div>
          </div>

          <div className="kpi-foot">
            <span> &bull; {formatCurrency(profitAnalytics.confirmedRevenue)} confirmed rev</span>
            <TrendingUp className="w-3.5 h-3.5 text-status-success-text" />
          </div>
        </article>

      </section>

      {/* ================= SECONDARY KPI ROW ================= */}
      <section className="kpi-row-3">

        {/* 2. Total stock (Clickable -> Opens Modal A) */}
        <article
          className="card kpi kpi-clickable"
          role="button"
          tabIndex={0}
          onClick={() => setActiveModal('stock')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              setActiveModal('stock')
            }
          }}
          aria-label="Open stock details"
        >
          <div className="kpi-head">
            <span className="kpi-label">Total stock</span>
            <span className="icon-badge green">
              <Layers className="w-4 h-4" />
            </span>
          </div>
          <div className="kpi-body">
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="kpi-value tabular-nums">
                {totalStockUnits.toLocaleString()} <span className="unit">units</span>
              </div>
              <div className="kpi-sub" style={{ marginTop: '8px' }}>
                <span className="badge warn">
                  <TrendingDown className="w-3 h-3" /> {lowStockItems.length} low stock
                </span>
              </div>
            </div>
            <div className="ring-wrap r100">
              <svg viewBox="0 0 100 100">
                <circle className="ring-track" cx="50" cy="50" r="40" />
                <circle
                  className="ring-progress green"
                  cx="50"
                  cy="50"
                  r="40"
                  style={{
                    strokeDasharray: 251.32,
                    strokeDashoffset: 251.32 * (1 - healthyStockPct / 100)
                  }}
                />
              </svg>
              <div className="ring-center">
                <strong className="tabular-nums">{healthyStockPct}%</strong>
                <span>healthy</span>
              </div>
            </div>
          </div>
          <div className="kpi-foot">
            <span>Open stock details</span>
            <ArrowRight className="w-3 h-3 text-status-success-text" />
          </div>
        </article>

        {/* 3. Restocked this week (Clickable -> Opens Modal G, with toggle for Today) */}
        <article
          className="card kpi kpi-clickable"
          role="button"
          tabIndex={0}
          onClick={() => {
            setActiveModal('restockList')
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              setActiveModal('restockList')
            }
          }}
          aria-label="Open restocked items"
        >
          <div className="kpi-head flex items-center justify-between">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="kpi-label truncate">
                {restockRange === 'weekly' ? 'Restocked this week' : 'Restocked today'}
              </span>
              <span className="icon-badge green shrink-0">
                <ArrowDownToLine className="w-4 h-4" />
              </span>
            </div>

            {/* Quick Toggle for This Week / Today */}
            <div
              className="inline-flex items-center p-0.5 bg-subtle rounded-lg text-[11px] font-semibold text-ink-secondary border border-border shrink-0"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setRestockRange('weekly')}
                className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                  restockRange === 'weekly'
                    ? 'bg-surface text-status-success-text shadow-2xs font-bold'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
                title="View restocks from this week (last 7 days)"
              >
                Week
              </button>
              <button
                type="button"
                onClick={() => setRestockRange('daily')}
                className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                  restockRange === 'daily'
                    ? 'bg-surface text-status-success-text shadow-2xs font-bold'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
                title="View restocks from today"
              >
                Today
              </button>
            </div>
          </div>
          <div className="kpi-body">
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="kpi-value text-status-success-text">
                {restockRange === 'weekly'
                  ? weeklyRestockedUnits > 0
                    ? `+${weeklyRestockedUnits.toLocaleString()}`
                    : '0'
                  : todayRestockedUnits > 0
                  ? `+${todayRestockedUnits.toLocaleString()}`
                  : '0'}{' '}
                <span className="unit">units</span>
              </div>
              <div className="kpi-sub" style={{ marginTop: '8px' }}>
                {restockRange === 'weekly' ? (
                  weeklyRestockedDistinct > 0 ? (
                    <span className="trend up">
                      <TrendingUp className="w-3 h-3" /> {weeklyRestockedDistinct} product{weeklyRestockedDistinct === 1 ? '' : 's'}
                    </span>
                  ) : (
                    <span className="text-xs text-ink-muted font-medium">0 items received this week</span>
                  )
                ) : todayRestockedDistinct > 0 ? (
                  <span className="trend up">
                    <TrendingUp className="w-3 h-3" /> {todayRestockedDistinct} product{todayRestockedDistinct === 1 ? '' : 's'}
                  </span>
                ) : (
                  <span className="text-xs text-ink-muted font-medium">0 items received today</span>
                )}
              </div>
            </div>
          </div>
          <div className="kpi-foot">
            <span>
              {restockRange === 'weekly'
                ? weeklyRestockedItems.length > 0
                  ? `${weeklyRestockedItems.length} intake${weeklyRestockedItems.length === 1 ? '' : 's'} recorded this week`
                  : 'Open restock details'
                : todayRestockedItems.length > 0
                ? `${todayRestockedItems.length} intake${todayRestockedItems.length === 1 ? '' : 's'} recorded today`
                : 'Open restock details'}
            </span>
            <ArrowRight className="w-3 h-3 text-status-success-text" />
          </div>
        </article>

        {/* 4. Required purchase price (Opens dedicated Batch Pricing Page) */}
        <article
          className="card kpi kpi-clickable"
          role="button"
          tabIndex={0}
          onClick={() => navigate('/batch-pricing')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              navigate('/batch-pricing')
            }
          }}
          aria-label="Open Batch Purchase Pricing page"
        >
          <div className="kpi-head flex items-center justify-between">
            <span className="kpi-label">
              Required purchase price <em className="asterisk">*</em>
            </span>
            <span className={`icon-badge ${pendingCostBatches.length === 0 && itemsNeedingPrice.length === 0 ? 'green' : 'amber'}`}>
              {pendingCostBatches.length === 0 && itemsNeedingPrice.length === 0 ? (
                <CheckCircle2 className="w-4 h-4 text-status-success-text" />
              ) : (
                <AlertTriangle className="w-4 h-4" />
              )}
            </span>
          </div>
          <div className="kpi-body">
            <div className="ring-wrap r80 shrink-0">
              <svg viewBox="0 0 100 100">
                <circle className="ring-track" cx="50" cy="50" r="40" />
                <circle
                  className={`ring-progress ${pendingCostBatches.length === 0 && itemsNeedingPrice.length === 0 ? 'green' : 'amber'}`}
                  cx="50"
                  cy="50"
                  r="40"
                  style={{
                    strokeDasharray: 251.32,
                    strokeDashoffset: 251.32 * (1 - validPricePct / 100)
                  }}
                />
              </svg>
              <div className="ring-center">
                <strong>{validPricePct}%</strong>
                <span>valid</span>
              </div>
            </div>
            <div className="flex-1 pl-3 min-w-0 flex flex-col justify-center">
              {pendingCostBatches.length === 0 && itemsNeedingPrice.length === 0 ? (
                <div className="space-y-1">
                  <div className="text-xs text-status-success-text font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-status-success-text shrink-0" />
                    <span>All batch prices set</span>
                  </div>
                  <p className="text-[11px] text-ink-muted leading-tight">
                    Click to review or edit any restock batch price.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <div>
                    <div className="text-xs font-bold text-status-warning-text flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-status-warning-text shrink-0" />
                      <span>
                        {pendingCostBatches.length > 0
                          ? `${pendingCostBatches.length} batch${pendingCostBatches.length === 1 ? '' : 'es'} need price`
                          : `${itemsNeedingPrice.length} item${itemsNeedingPrice.length === 1 ? '' : 's'} missing price`}
                      </span>
                    </div>
                    <p className="text-[11px] text-ink-secondary leading-tight mt-0.5">
                      Profit waits until restock batch purchase prices are set.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      navigate('/batch-pricing')
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-status-warning-bg text-status-warning-text border border-border font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer active:scale-95"
                    title="Open Batch Purchase Pricing page"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>
                      Set Batch Prices ({pendingCostBatches.length > 0 ? pendingCostBatches.length : itemsNeedingPrice.length})
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
          <div className="kpi-foot">
            <span>
              {validPriceCount} of {products.length} items have a valid purchase price
            </span>
            <ArrowRight className="w-3 h-3 text-status-warning-text" />
          </div>
        </article>

      </section>

      {/* ================= MAIN GRID ================= */}
      <section className="main-grid">

        {/* ---- Weekly / Daily Sales Card (Clickable -> Opens Modal B) ---- */}
        <article
          className="card sales-card"
          role="button"
          tabIndex={0}
          onClick={(e) => {
            if (e.target.closest('#salesFilters')) return
            setActiveModal('sales')
          }}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('#salesFilters')) {
              e.preventDefault()
              setActiveModal('sales')
            }
          }}
          aria-label="Open sales detail"
        >
          <div className="card-head" style={{ marginBottom: 0 }}>
            <div>
              <h2>
                {salesRange === 'weekly'
                  ? 'Weekly sales'
                  : salesRange === 'daily'
                  ? 'Daily sales'
                  : salesRange === 'monthly'
                  ? 'Monthly sales'
                  : 'Custom sales'}
              </h2>
              <p className="sub">
                {salesRange === 'weekly'
                  ? 'Last 7 days performance'
                  : salesRange === 'daily'
                  ? `${currentDateLong} performance`
                  : salesRange === 'monthly'
                  ? 'This month performance'
                  : (customSalesLabel || 'Custom period')}
              </p>
            </div>
            <div className="pills" id="salesFilters" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className={`pill ${salesRange === 'weekly' ? 'active' : ''}`}
                onClick={() => setSalesRange('weekly')}
              >
                Weekly
              </button>
              <button
                type="button"
                className={`pill ${salesRange === 'daily' ? 'active' : ''}`}
                onClick={() => setSalesRange('daily')}
              >
                Daily
              </button>
              <button
                type="button"
                className={`pill ${salesRange === 'monthly' ? 'active' : ''}`}
                onClick={() => setSalesRange('monthly')}
              >
                Monthly
              </button>
              <button
                type="button"
                className={`pill ${salesRange === 'custom' ? 'active' : ''}`}
                onClick={() => {
                  setDateTarget('sales')
                  setActiveModal('date')
                }}
              >
                Custom
              </button>
            </div>
          </div>

          <div className="sales-body">
            <div>
              <div className="big-value">{currentSalesDisplay.value}</div>
              <div className="muted" style={{ fontSize: '12.5px', fontWeight: 500, marginTop: '4px' }}>
                {currentSalesDisplay.sub}
              </div>
            </div>
            <span className="open-hint">
              <ExternalLink className="w-3.5 h-3.5" />
              <span>View detail</span>
            </span>
          </div>

          <div className="bars" id="salesBars">
            {salesChartBars.map((bar, idx) => (
              <div key={idx} className="bar-col">
                <div className="bar-track">
                  <div
                    className={`bar ${bar.isToday ? 'hi' : ''}`}
                    style={{ height: `${bar.heightPct}%` }}
                    data-val={formatCurrency(bar.value)}
                  />
                </div>
                <span className="bar-lbl">{bar.label}</span>
              </div>
            ))}
          </div>
        </article>

        {/* ---- Operating Expenses ---- */}
        <article className="card exp-card">
          <div className="card-head" style={{ marginBottom: 0 }}>
            <div>
              <h2>Operating expenses</h2>
              <p className="sub">{expensesPeriodLabel}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {filteredExpenses.length > 0 && (
                <button
                  type="button"
                  className="ghost-btn"
                  onClick={() => setActiveModal('expenseList')}
                  title="View full expense records"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>View list</span>
                </button>
              )}
              <button
                type="button"
                className="ghost-btn"
                onClick={() => {
                  setNewExpenseDate(new Date().toISOString().split('T')[0])
                  setActiveModal('expense')
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add expense</span>
              </button>
            </div>
          </div>

          <div className="exp-top">
            <div
              className="donut-wrap cursor-pointer"
              onClick={() => setActiveModal('expenseList')}
              title="Click to view all expenses"
            >
              <div className="donut" style={{ background: conicGradientStyle }}>
                <div className="donut-hole">
                  <strong className="tabular-nums">{formatCurrency(totalExpenses)}</strong>
                  <span>expenses</span>
                </div>
              </div>
            </div>
            {expenseCategoriesBreakdown.length === 0 ? (
              <div className="flex-1 py-2 text-ink-muted space-y-1">
                <p className="text-xs font-semibold text-ink-secondary">No expenses recorded for {expensesPeriodLabel}</p>
                <p className="text-[11.5px] text-ink-muted">
                  Click <b>+ Add expense</b> to record store rent, utilities, restocking, or packaging overhead in real time.
                </p>
              </div>
            ) : (
              <ul
                className="legend cursor-pointer"
                onClick={() => setActiveModal('expenseList')}
                title="Click to view all records"
              >
                {expenseCategoriesBreakdown.map((item, idx) => (
                  <li key={idx}>
                    <span className="dot" style={{ backgroundColor: item.colorHex }} />
                    <span className="lg-name">{item.name}</span>
                    <span className="text-[11px] font-semibold text-ink-muted tabular-nums">{item.pct}%</span>
                    <span className="lg-val tabular-nums">{formatCurrency(item.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </article>

      </section>



      {/* ================= MODAL A · STOCK DETAILS ================= */}
      {activeModal === 'stock' && (
        <div
          className="dashboard-modal-overlay open"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null)
          }}
        >
          <div className="dashboard-modal wide" role="dialog" aria-modal="true">
            <button
              type="button"
              className="dashboard-modal-x"
              onClick={() => setActiveModal(null)}
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
            <h3>Stock details</h3>
            <p className="modal-sub">{activeOrg?.name || tenantName || 'OMESTOCK'} &bull; snapshot as of today</p>

            <div className="stat-grid">
              <div className="stat-tile">
                <div className="st-lbl">Total units</div>
                <div className="st-val">{totalStockUnits.toLocaleString()}</div>
              </div>
              <div className="stat-tile warn">
                <div className="st-lbl">Low stock</div>
                <div className="st-val">{lowStockItems.length}</div>
              </div>
              <div className="stat-tile warn">
                <div className="st-lbl">Price &lt; 1.00</div>
                <div className="st-val">{itemsNeedingPrice.length}</div>
              </div>
              <div className="stat-tile ok">
                <div className="st-lbl">Categories</div>
                <div className="st-val">{categories.length}</div>
              </div>
            </div>

            <div className="split">
              <div className="donut-wrap">
                <div
                  className="donut"
                  style={{
                    background: categoryConicGradient
                  }}
                >
                  <div className="donut-hole">
                    <strong>{totalStockUnits.toLocaleString()}</strong>
                    <span>units</span>
                  </div>
                </div>
              </div>
              <ul className="legend">
                {categoryBreakdown.map((c, idx) => (
                  <li key={idx}>
                    <span className="dot" style={{ background: c.color }} />
                    <span className="lg-name">{c.name}</span>
                    <span className="lg-val">{c.pct}%</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="modal-footer-line">
              <span>
                <b>{healthyStockPct}%</b> of stock is healthy
              </span>
              <span>{lowStockItems.length} items below reorder point</span>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL B · TODAY'S SALES DETAIL ================= */}
      {activeModal === 'sales' && (
        <div
          className="dashboard-modal-overlay open"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null)
          }}
        >
          <div className="dashboard-modal wide" role="dialog" aria-modal="true">
            <button
              type="button"
              className="dashboard-modal-x"
              onClick={() => setActiveModal(null)}
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
            <h3>{activeModalSalesList.title}</h3>
            <p className="modal-sub">{activeModalSalesList.subtitle}</p>

            {/* Quick Filter Pills inside Sales Modal */}
            <div className="pills my-3">
              <button
                type="button"
                className={`pill ${salesRange === 'weekly' ? 'active' : ''}`}
                onClick={() => setSalesRange('weekly')}
              >
                Weekly
              </button>
              <button
                type="button"
                className={`pill ${salesRange === 'daily' ? 'active' : ''}`}
                onClick={() => setSalesRange('daily')}
              >
                Daily
              </button>
              <button
                type="button"
                className={`pill ${salesRange === 'monthly' ? 'active' : ''}`}
                onClick={() => setSalesRange('monthly')}
              >
                Monthly
              </button>
              <button
                type="button"
                className={`pill ${salesRange === 'custom' ? 'active' : ''}`}
                onClick={() => {
                  setDateTarget('sales')
                  setActiveModal('date')
                }}
              >
                Custom Date
              </button>
            </div>

            {activeModalSalesList.isFallback && (
              <div className="mb-4 px-3.5 py-2.5 bg-status-success-bg border border-border rounded-xl flex items-center gap-2 text-xs text-status-success-text">
                <Store className="w-4 h-4 text-status-success-text flex-shrink-0" />
                <span>No sales recorded today yet. Showing recent transactions from your store history.</span>
              </div>
            )}

            {activeModalSalesList.list.length === 0 ? (
              <div className="py-12 text-center text-ink-muted space-y-2">
                <Receipt className="w-8 h-8 text-ink-muted mx-auto" />
                <p className="text-sm font-semibold text-ink-secondary">No transactions recorded</p>
                <p className="text-xs text-ink-muted">Transactions processed in the POS will appear here in real time.</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Time / Date</th>
                      <th>Receipt &amp; Items</th>
                      <th style={{ textAlign: 'center' }}>Qty</th>
                      <th>Payment</th>
                      <th className="num">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeModalSalesList.list.map((sale) => {
                      const saleDate = new Date(sale.createdAt || sale.timestamp || Date.now())
                      const timeStr = saleDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
                      const dateStr = saleDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
                      const invoiceNum = sale.invoiceNumber || sale.receiptNumber || 'REC-SALE'
                      const items = Array.isArray(sale.items) ? sale.items : []
                      const totalQty = items.reduce((acc, it) => acc + (Number(it.quantity) || 1), 0) || 1
                      const primaryItem = items[0]?.productName || items[0]?.name || 'Sale Item'
                      const otherCount = items.length - 1
                      const totalAmt = Number(sale.totalAmount ?? sale.total ?? 0)
                      const allItemsTooltip = items.map((it) => `${it.productName || it.name || 'Item'} (x${it.quantity || 1})`).join(', ')

                      return (
                        <tr key={sale.id || sale._id}>
                          <td>
                            <span className="tpill">{timeStr}</span>
                            <span className="block text-[10px] text-ink-muted mt-0.5">{dateStr}</span>
                          </td>
                          <td>
                            <div className="font-bold text-ink-primary truncate max-w-xs" title={allItemsTooltip}>
                              {primaryItem}
                              {otherCount > 0 && (
                                <span className="text-[11px] font-normal text-ink-secondary ml-1.5 cursor-help" title={allItemsTooltip}>
                                  +{otherCount} more
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] font-mono text-ink-muted">
                              {invoiceNum} {sale.storeName ? `• ${sale.storeName}` : ''}
                            </div>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <span className="qpill">{totalQty}</span>
                          </td>
                          <td>
                            <span className="text-xs font-semibold text-ink-secondary">
                              {sale.paymentMethod || 'Cash'}
                            </span>
                          </td>
                          <td className="num">
                            <b>{formatCurrency(totalAmt)}</b>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={4}>Grand total</td>
                      <td className="num">
                        {formatCurrency(
                          activeModalSalesList.list.reduce(
                            (acc, it) => acc + Number(it.totalAmount ?? it.total ?? 0),
                            0
                          )
                        )}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}

            <div className="modal-footer-line">
              <span>
                Showing <b>{activeModalSalesList.list.length}</b> transactions
              </span>
              <span>
                Grand total:{' '}
                <b>
                  {formatCurrency(
                    activeModalSalesList.list.reduce(
                      (acc, it) => acc + Number(it.totalAmount ?? it.total ?? 0),
                      0
                    )
                  )}
                </b>
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL C · CUSTOM DATE RANGE ================= */}
      {activeModal === 'date' && (
        <div
          className="dashboard-modal-overlay open"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null)
          }}
        >
          <div className="dashboard-modal" role="dialog" aria-modal="true">
            <button
              type="button"
              className="dashboard-modal-x"
              onClick={() => setActiveModal(null)}
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
            <h3>
              {dateTarget === 'sales'
                ? 'Custom sales range'
                : dateTarget === 'restock'
                ? 'Custom restock range'
                : 'Custom profit range'}
            </h3>
            <p className="modal-sub">Choose a start and end date to filter the figures.</p>

            {/* Quick date presets */}
            <div className="flex items-center gap-1.5 flex-wrap mb-3.5">
              <span className="text-[11px] text-ink-muted font-semibold uppercase tracking-wider mr-1">Presets:</span>
              <button
                type="button"
                className="text-xs px-2.5 py-1 bg-subtle hover:bg-subtle text-ink-secondary rounded-lg transition-colors font-medium"
                onClick={() => {
                  const today = new Date().toISOString().split('T')[0]
                  setCustomStartDate(today)
                  setCustomEndDate(today)
                }}
              >
                Today
              </button>
              <button
                type="button"
                className="text-xs px-2.5 py-1 bg-subtle hover:bg-subtle text-ink-secondary rounded-lg transition-colors font-medium"
                onClick={() => {
                  const y = new Date()
                  y.setDate(y.getDate() - 1)
                  const yStr = y.toISOString().split('T')[0]
                  setCustomStartDate(yStr)
                  setCustomEndDate(yStr)
                }}
              >
                Yesterday
              </button>
              <button
                type="button"
                className="text-xs px-2.5 py-1 bg-subtle hover:bg-subtle text-ink-secondary rounded-lg transition-colors font-medium"
                onClick={() => {
                  const d = new Date()
                  const end = d.toISOString().split('T')[0]
                  d.setDate(d.getDate() - 6)
                  setCustomStartDate(d.toISOString().split('T')[0])
                  setCustomEndDate(end)
                }}
              >
                Past 7 Days
              </button>
              <button
                type="button"
                className="text-xs px-2.5 py-1 bg-subtle hover:bg-subtle text-ink-secondary rounded-lg transition-colors font-medium"
                onClick={() => {
                  const now = new Date()
                  const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0]
                  setCustomStartDate(start)
                  setCustomEndDate(now.toISOString().split('T')[0])
                }}
              >
                This Month
              </button>
            </div>

            <div className="field-row">
              <div className="field">
                <label htmlFor="dashStartDate">Start date</label>
                <input
                  type="date"
                  id="dashStartDate"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="dashEndDate">End date</label>
                <input
                  type="date"
                  id="dashEndDate"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                />
              </div>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setActiveModal(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-solid"
                onClick={handleApplyDateRange}
              >
                <Check className="w-4 h-4" />
                <span>Apply</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL D · ADD EXPENSE ================= */}
      {activeModal === 'expense' && (
        <div
          className="dashboard-modal-overlay open"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null)
          }}
        >
          <div className="dashboard-modal" role="dialog" aria-modal="true">
            <button
              type="button"
              className="dashboard-modal-x"
              onClick={() => setActiveModal(null)}
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
            <h3>Record store expense</h3>
            <p className="modal-sub">Add operational overhead synced in real time across all sessions.</p>

            <form onSubmit={handleAddExpense} className="space-y-4">
              <div className="field">
                <label>Category</label>
                <select
                  value={newExpenseCat}
                  onChange={(e) => setNewExpenseCat(e.target.value)}
                >
                  <option value="Utilities">Water, Electricity &amp; Internet</option>
                  <option value="Staff">Worker Pay / Salary</option>
                  <option value="Packaging">Bags, Boxes &amp; Supplies</option>
                  <option value="Rent">Shop Rent</option>
                  <option value="Logistics & Transport">Delivery &amp; Transport</option>
                  <option value="Maintenance">Repairs &amp; Fixing</option>
                  <option value="Other">Other Costs</option>
                </select>
              </div>

              <div className="field">
                <label>Date</label>
                <input
                  type="date"
                  value={newExpenseDate}
                  onChange={(e) => setNewExpenseDate(e.target.value)}
                  required
                />
              </div>

              <div className="field">
                <label>Amount (ETB)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="e.g. 500.00"
                  value={newExpenseAmount}
                  onChange={(e) => setNewExpenseAmount(e.target.value)}
                  required
                  autoFocus
                />
              </div>

              <div className="field">
                <label>Notes / Receipt details (optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Electric bill for Store 1"
                  value={newExpenseNote}
                  onChange={(e) => setNewExpenseNote(e.target.value)}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setActiveModal(null)}
                  disabled={isSavingExpense}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-solid" disabled={isSavingExpense}>
                  {isSavingExpense ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Save Expense</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL E · EXPENSES DETAIL LIST ================= */}
      {activeModal === 'expenseList' && (
        <div
          className="dashboard-modal-overlay open"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null)
          }}
        >
          <div className="dashboard-modal wide" role="dialog" aria-modal="true">
            <button
              type="button"
              className="dashboard-modal-x"
              onClick={() => setActiveModal(null)}
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
            <h3>{expensesPeriodLabel} store expenses</h3>
            <p className="modal-sub">
              {filteredExpenses.length} expense record{filteredExpenses.length === 1 ? '' : 's'} &bull; Total: {formatCurrency(totalExpenses)}
            </p>

            {filteredExpenses.length === 0 ? (
              <div className="py-12 text-center text-ink-muted space-y-3">
                <Banknote className="w-10 h-10 text-ink-muted mx-auto" />
                <p className="text-sm font-semibold text-ink-secondary">No expenses recorded for {expensesPeriodLabel}</p>
                <p className="text-xs text-ink-muted max-w-sm mx-auto">
                  Log operational costs like electricity, rent, logistics, or maintenance to calculate net operating profits.
                </p>
                <button
                  type="button"
                  className="btn-solid mx-auto inline-flex items-center gap-1.5"
                  onClick={() => {
                    setNewExpenseDate(new Date().toISOString().split('T')[0])
                    setActiveModal('expense')
                  }}
                >
                  <Plus className="w-4 h-4" />
                  <span>Add First Expense</span>
                </button>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Category</th>
                      <th>Notes / Description</th>
                      <th>Logged By</th>
                      <th className="num">Amount</th>
                      <th style={{ width: '44px', textAlign: 'center' }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredExpenses.map((exp) => (
                      <tr key={exp.id || exp._id}>
                        <td>
                          <span className="tpill">{exp.date}</span>
                        </td>
                        <td>
                          <span className="font-bold text-ink-primary">{exp.category}</span>
                          {exp.isSettlement && (
                            <span className="ml-1.5 text-[10px] bg-status-warning-bg text-status-warning-text px-1.5 py-0.5 rounded font-medium border border-border">
                              Staff Settlement
                            </span>
                          )}
                        </td>
                        <td>
                          <span className="text-xs text-ink-secondary">{exp.note || '—'}</span>
                        </td>
                        <td>
                          <span className="text-xs text-ink-secondary">{exp.recordedBy || 'Owner'}</span>
                        </td>
                        <td className="num">
                          <b>{formatCurrency(exp.amount)}</b>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          {!exp.isSettlement ? (
                            <button
                              type="button"
                              className="text-ink-muted hover:text-status-danger-text transition-colors p-1"
                              title="Delete this expense"
                              onClick={() => handleDeleteExpense(exp)}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <span className="text-xs text-ink-muted" title="Commission payout (manage in Staff page)">&bull;</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={4}>Total Expenses ({expensesPeriodLabel})</td>
                      <td className="num">{formatCurrency(totalExpenses)}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}

            <div className="modal-footer-line">
              <span>
                Showing <b>{filteredExpenses.length}</b> records
              </span>
              <button
                type="button"
                className="btn-solid text-xs py-1.5 px-3"
                onClick={() => {
                  setNewExpenseDate(new Date().toISOString().split('T')[0])
                  setActiveModal('expense')
                }}
              >
                <Plus className="w-3.5 h-3.5 mr-1" />
                <span>Record New Expense</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: SET MISSING PURCHASE PRICES ================= */}
      {activeModal === 'setPriceList' && (
        <div
          className="dashboard-modal-overlay open z-50"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleRequestClosePriceModal()
          }}
        >
          <div className="dashboard-modal wide max-w-4xl" role="dialog" aria-modal="true">
            <button
              type="button"
              className="dashboard-modal-x"
              onClick={handleRequestClosePriceModal}
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-border">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base sm:text-lg font-bold text-ink-primary">Required Purchase Prices</h3>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-status-warning-bg text-status-warning-text border border-border">
                    {itemsNeedingPrice.length} item{itemsNeedingPrice.length === 1 ? '' : 's'} missing
                  </span>
                </div>
                <p className="text-xs text-ink-secondary mt-0.5">
                  Set unit cost prices to ensure accurate total inventory valuation ({formatCurrency(totalInventoryValue)}) and profit analytics.
                </p>
              </div>

              {enteredPricesCount > 1 && (
                <button
                  type="button"
                  onClick={handleSaveAllEnteredPrices}
                  disabled={isSavingAllPrices}
                  className="btn-solid bg-primary hover:bg-primary text-primary-foreground text-xs px-3.5 py-2 rounded-xl font-bold flex items-center gap-1.5 shrink-0 shadow-sm cursor-pointer"
                >
                  {isSavingAllPrices ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>Save All Entered ({enteredPricesCount})</span>
                </button>
              )}
            </div>

            {/* Search & Summary Bar */}
            <div className="flex items-center justify-between gap-3 my-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter by product name, code, category..."
                  value={priceSearchQuery}
                  onChange={(e) => setPriceSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-subtle border border-border rounded-xl focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent"
                />
              </div>

              <div className="text-xs text-ink-secondary">
                Showing <b>{filteredItemsNeedingPrice.length}</b> of {itemsNeedingPrice.length} items
              </div>
            </div>

            {/* List / Table */}
            {itemsNeedingPrice.length === 0 ? (
              <div className="py-12 text-center text-ink-secondary bg-status-success-bg rounded-2xl border border-border space-y-2 my-2">
                <CheckCircle2 className="w-10 h-10 text-status-success-text mx-auto" />
                <h4 className="text-sm font-bold text-ink-primary">All Purchase Prices are Configured!</h4>
                <p className="text-xs text-ink-secondary max-w-md mx-auto">
                  Every product has a valid cost price. Total inventory value and gross margins are calculated with 100% accuracy.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="btn-solid bg-primary hover:bg-primary text-primary-foreground text-xs px-4 py-2 rounded-xl font-bold"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : filteredItemsNeedingPrice.length === 0 ? (
              <div className="py-8 text-center text-ink-muted text-xs bg-subtle rounded-2xl border border-border my-2">
                No items match "{priceSearchQuery}".
              </div>
            ) : (
              <div className="table-wrap max-h-[55vh] overflow-y-auto border border-border rounded-2xl">
                <table className="tbl text-xs">
                  <thead className="sticky top-0 bg-subtle backdrop-blur-xs z-10 border-b border-border">
                    <tr>
                      <th className="py-2.5 px-3">Product</th>
                      <th className="py-2.5 px-2 text-center">In Stock</th>
                      <th className="py-2.5 px-2 text-right">Selling Price</th>
                      <th className="py-2.5 px-3 min-w-[190px]">Purchase / Cost Price</th>
                      <th className="py-2.5 px-2 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredItemsNeedingPrice.map((p) => {
                      const prodId = p._id || p.id
                      const inputValue = priceInputs[p.id] ?? priceInputs[p._id] ?? ''
                      const isSaving = Boolean(savingPriceIds[prodId])
                      const sellingPrice = p.sellingPrice || p.price || 0

                      return (
                        <tr key={prodId} className="hover:bg-subtle transition-colors">
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-ink-primary">{p.name}</div>
                            <div className="flex items-center gap-2 mt-0.5 text-[11px] text-ink-muted">
                              <span className="font-mono">{p.code || 'NO-CODE'}</span>
                              <span>&bull;</span>
                              <span>{p.category || 'General'}</span>
                              <span>&bull;</span>
                              <span>{p.unit || 'Piece'}</span>
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold text-ink-secondary">
                            {p.stock ?? 0}
                          </td>
                          <td className="py-2.5 px-2 text-right font-medium text-status-success-text">
                            {sellingPrice > 0 ? formatCurrency(sellingPrice) : '—'}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="relative flex items-center">
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                placeholder={sellingPrice > 0 ? `e.g. ${(sellingPrice * 0.75).toFixed(0)}` : 'e.g. 150.00'}
                                value={inputValue}
                                onChange={(e) => {
                                  const val = e.target.value
                                  setPriceInputs((prev) => ({
                                    ...prev,
                                    [p.id]: val,
                                    [p._id]: val
                                  }))
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault()
                                    handleSaveItemPrice(p)
                                  }
                                }}
                                className="w-full pr-10 pl-2.5 py-1.5 text-xs bg-surface border border-border rounded-xl font-bold text-ink-primary focus:outline-none focus:ring-2 focus:ring-accent/20 focus:border-accent"
                              />
                              <span className="absolute right-2.5 text-[10px] font-bold text-ink-muted uppercase pointer-events-none">
                                ETB
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => handleSaveItemPrice(p)}
                              disabled={isSaving || !inputValue}
                              className={`px-3 py-1.5 rounded-xl font-bold text-xs inline-flex items-center gap-1 transition-all cursor-pointer ${
                                !inputValue
                                  ? 'bg-subtle text-ink-muted cursor-not-allowed'
                                  : 'bg-primary hover:bg-primary text-primary-foreground shadow-xs active:scale-95'
                              }`}
                              title="Save purchase price for this item"
                            >
                              {isSaving ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                              <span>Save</span>
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Modal Actions Footer */}
            <div className="flex items-center justify-between pt-3 mt-3 border-t border-border">
              <span className="text-xs text-ink-muted">
                {itemsNeedingPrice.length > 0 ? (
                  <span className="text-status-warning-text font-semibold flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>{itemsNeedingPrice.length} item{itemsNeedingPrice.length === 1 ? '' : 's'} still need pricing</span>
                  </span>
                ) : (
                  <span className="text-status-success-text font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>All items have valid purchase prices</span>
                  </span>
                )}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="btn-ghost text-xs px-4 py-2"
                  onClick={handleRequestClosePriceModal}
                >
                  Close
                </button>
                {enteredPricesCount > 0 && (
                  <button
                    type="button"
                    onClick={handleSaveAllEnteredPrices}
                    disabled={isSavingAllPrices}
                    className="btn-solid text-xs px-4 py-2 flex items-center gap-1.5"
                  >
                    {isSavingAllPrices ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                    <span>Save All ({enteredPricesCount})</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= CONFIRMATION MODAL: UNSET PRICES WARNING ================= */}
      {showExitPriceConfirm && (
        <div
          className="dashboard-modal-overlay open z-[60]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowExitPriceConfirm(false)
          }}
        >
          <div className="dashboard-modal max-w-md p-6 bg-surface rounded-3xl shadow-2xl border border-border" role="dialog" aria-modal="true">
            <div className="w-12 h-12 rounded-2xl bg-status-warning-text/15 text-status-warning-text flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <h3 className="text-base font-bold text-ink-primary mb-2">
              Incomplete Purchase Prices
            </h3>

            <p className="text-xs text-ink-secondary leading-relaxed mb-4">
              You still have <strong className="text-status-warning-text">{itemsNeedingPrice.length} product{itemsNeedingPrice.length === 1 ? '' : 's'}</strong> without a purchase price. If you exit now, your <strong>Total Inventory Value</strong> and gross profit analytics will be inaccurate.
            </p>

            <div className="p-3 bg-status-warning-bg rounded-xl border border-border text-xs text-status-warning-text mb-5 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-status-warning-text shrink-0 mt-0.5" />
              <span>Items without purchase prices are calculated as 0.00 ETB in the total inventory valuation.</span>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleConfirmExitPriceModal}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-ink-secondary hover:text-ink-primary hover:bg-subtle transition-colors cursor-pointer"
              >
                Exit Anyway
              </button>
              <button
                type="button"
                onClick={() => setShowExitPriceConfirm(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-primary hover:bg-primary text-primary-foreground shadow-sm transition-all cursor-pointer"
              >
                Continue Setting Prices
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= CENTERED NOTIFICATION: MISSING PURCHASE PRICES ================= */}
      {showPricePrompt && (itemsNeedingPrice.length > 0 || pendingCostBatches.length > 0) && activeModal !== 'setPriceList' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--backdrop)] backdrop-blur-sm animate-in fade-in duration-200"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleDismissPricePrompt()
          }}
        >
          <div
            className="relative w-full max-w-md bg-surface rounded-3xl border border-border p-6 animate-in zoom-in-95 duration-200"
            role="dialog"
            aria-modal="true"
          >
            <button
              type="button"
              onClick={handleDismissPricePrompt}
              className="absolute top-4 right-4 text-ink-muted hover:text-ink-secondary p-1.5 rounded-xl hover:bg-subtle transition-colors cursor-pointer"
              aria-label="Dismiss notice"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-start gap-3.5 mb-3.5">
              <div className="w-12 h-12 rounded-2xl bg-status-warning-text/15 text-status-warning-text flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="pr-6">
                <h3 className="text-base font-bold text-ink-primary">Missing Purchase Prices</h3>
                <p className="text-xs text-status-warning-text font-semibold mt-0.5">
                  {pendingCostBatches.length > 0
                    ? `${pendingCostBatches.length} restock batch${pendingCostBatches.length === 1 ? '' : 'es'} need cost price`
                    : `${itemsNeedingPrice.length} product${itemsNeedingPrice.length === 1 ? '' : 's'} need cost price`}
                </p>
              </div>
            </div>

            <p className="text-xs text-ink-secondary leading-relaxed mb-3.5">
              To calculate your <strong>Confirmed Net Profit</strong> and gross profit margins with 100% accuracy, please enter the unit cost price for all unpriced restock batches.
            </p>

            <div className="p-3 bg-status-warning-bg rounded-xl border border-border text-xs text-status-warning-text mb-4 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-status-warning-text shrink-0 mt-0.5" />
              <span>Products without cost prices are currently excluded from total valuation.</span>
            </div>

            <div className="pt-3 border-t border-border flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-xs text-ink-secondary cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={dontShowAgainChecked}
                  onChange={(e) => setDontShowAgainChecked(e.target.checked)}
                  className="w-4 h-4 rounded text-status-warning-text focus:ring-accent/20 border-border"
                />
                <span>Don't remind for 24h</span>
              </label>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleDismissPricePrompt}
                  className="px-3.5 py-2 text-xs font-semibold text-ink-secondary hover:text-ink-primary rounded-xl hover:bg-subtle transition-colors cursor-pointer"
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowPricePrompt(false)
                    navigate('/batch-pricing')
                  }}
                  className="px-4 py-2 bg-primary text-primary-foreground font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer active:scale-95 inline-flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Set Prices Now</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL G · RESTOCKED ITEMS LIST (SIMPLIFIED) ================= */}
      {activeModal === 'restockList' && (
        <div
          className="dashboard-modal-overlay open z-50"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null)
          }}
        >
          <div className="dashboard-modal wide !max-w-3xl !w-[95vw] max-h-[88vh] flex flex-col p-6 rounded-3xl bg-surface shadow-2xl border border-border" role="dialog" aria-modal="true">
            <button
              type="button"
              className="dashboard-modal-x"
              onClick={() => setActiveModal(null)}
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Clean Header */}
            <div className="pr-10 pb-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="text-base sm:text-lg font-bold text-ink-primary">
                  {restockRange === 'daily'
                    ? "Today's Restocked Items"
                    : restockRange === 'weekly'
                    ? 'Restocked This Week'
                    : 'Restocked Items'}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-status-success-bg text-status-success-text tabular-nums">
                  +{modalDisplayRestockItems.reduce((acc, it) => acc + it.quantity, 0).toLocaleString()} units
                </span>
              </div>
              <p className="text-xs text-ink-secondary mt-1">
                {modalDisplayRestockItems.length} restock {modalDisplayRestockItems.length === 1 ? 'entry' : 'entries'} &bull; {new Set(modalDisplayRestockItems.map((it) => it.productId || it.productName)).size} distinct items
              </p>
            </div>

            {/* Compact Search + Location Filter */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 pb-4">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  className="w-full pl-8 pr-8 py-2 text-xs bg-subtle rounded-xl focus:bg-app focus:outline-none text-ink-primary"
                  placeholder="Search item..."
                  value={restockSearchQuery}
                  onChange={(e) => setRestockSearchQuery(e.target.value)}
                />
                {restockSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setRestockSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-secondary cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <select
                className="text-xs bg-subtle rounded-xl px-3 py-2 focus:bg-app focus:outline-none font-medium text-ink-secondary cursor-pointer"
                value={restockLocationFilter}
                onChange={(e) => setRestockLocationFilter(e.target.value)}
              >
                <option value="ALL">All locations</option>
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Clean List or Empty State */}
            {modalDisplayRestockItems.length === 0 ? (
              <div className="py-12 text-center text-ink-muted bg-subtle rounded-2xl space-y-2 my-2">
                <ArrowDownToLine className="w-8 h-8 text-ink-muted mx-auto" />
                <p className="text-sm font-semibold text-ink-secondary">No restocked items found</p>
                <p className="text-xs text-ink-muted">
                  {restockSearchQuery || restockLocationFilter !== 'ALL'
                    ? 'Try clearing your search or location filter.'
                    : 'No stock has been added in this period yet.'}
                </p>
              </div>
            ) : (
              <div className="flex-1 max-h-[54vh] overflow-y-auto space-y-2 pr-1">
                {modalDisplayRestockItems.map((item) => {
                  const d = new Date(item.createdAt || item.date)
                  const timeStr = !isNaN(d.getTime()) ? d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : ''
                  const dateStr = item.date || (!isNaN(d.getTime()) ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—')

                  return (
                    <div
                      key={item.uniqueKey}
                      className="px-4 py-3 rounded-xl bg-subtle/60 hover:bg-subtle transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-ink-primary text-xs sm:text-sm truncate">
                            {item.productName}
                          </span>
                          {item.productCode && (
                            <span className="text-[10px] font-mono text-ink-muted tabular-nums">
                              {item.productCode}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-ink-secondary tabular-nums">
                          <span>{dateStr}{timeStr ? ` · ${timeStr}` : ''}</span>
                          <span>&bull;</span>
                          <span>{item.destinationName}</span>
                          <span>&bull;</span>
                          <span>By {item.recordedBy || 'Owner'}</span>
                        </div>
                      </div>

                      <div className="text-right shrink-0 tabular-nums">
                        <div className="text-xs sm:text-sm font-extrabold text-status-success-text">
                          +{item.quantity.toLocaleString()} {item.unit || 'pcs'}
                        </div>
                        {item.costPerUnit > 0 && (
                          <div className="text-[10.5px] text-ink-muted">
                            @ {formatCurrency(item.costPerUnit)}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {/* Footer Line */}
            <div className="flex items-center justify-between pt-3 mt-3 border-t border-border text-xs text-ink-secondary">
              <span>
                Showing <b>{modalDisplayRestockItems.length}</b> restock record{modalDisplayRestockItems.length === 1 ? '' : 's'}
              </span>
              <button
                type="button"
                className="btn-ghost text-xs px-4 py-2"
                onClick={() => setActiveModal(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL H · RECORD STOCK INTAKE ================= */}
      {activeModal === 'addRestock' && (
        <div
          className="dashboard-modal-overlay open"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal('restockList')
          }}
        >
          <div className="dashboard-modal" role="dialog" aria-modal="true">
            <button
              type="button"
              className="dashboard-modal-x"
              onClick={() => setActiveModal('restockList')}
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
            <h3>Record stock intake</h3>
            <p className="modal-sub">Add arrived items and restock inventory directly in real time.</p>

            <form onSubmit={handleRecordRestockSubmit} className="space-y-4">
              <div className="field">
                <label>Product *</label>
                <select
                  value={newRestockProductId}
                  onChange={(e) => {
                    const pid = e.target.value
                    setNewRestockProductId(pid)
                    const p = products.find((prod) => prod.id === pid || prod._id === pid)
                    if (p) {
                      if (p.costPrice) setNewRestockCost(String(p.costPrice))
                      if (p.sellingPrice) setNewRestockSelling(String(p.sellingPrice))
                    }
                  }}
                  required
                >
                  <option value="">-- Choose item to stock in --</option>
                  {products.map((p) => (
                    <option key={p.id || p._id} value={p.id || p._id}>
                      {p.name} {p.code ? `[${p.code}]` : ''} ({p.category || 'General'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Quantity to Add *</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={newRestockQty}
                    onChange={(e) => setNewRestockQty(e.target.value)}
                    placeholder="e.g. 20"
                    required
                  />
                </div>
                <div className="field">
                  <label>Intake Date *</label>
                  <input
                    type="date"
                    value={newRestockDate}
                    onChange={(e) => setNewRestockDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Destination Location *</label>
                  <select
                    value={
                      newRestockDestId
                        ? `${newRestockDestType}:${newRestockDestId}`
                        : stores[0]
                        ? `store:${stores[0].id}`
                        : ''
                    }
                    onChange={(e) => {
                      const val = e.target.value
                      if (val) {
                        const [type, id] = val.split(':')
                        setNewRestockDestType(type)
                        setNewRestockDestId(id)
                      }
                    }}
                  >
                    <optgroup label="Stores">
                      {stores.map((s) => (
                        <option key={s.id} value={`store:${s.id}`}>
                          Store: {s.name}
                        </option>
                      ))}
                    </optgroup>
                    {warehouses.length > 0 && (
                      <optgroup label="Warehouses">
                        {warehouses.map((w) => (
                          <option key={w.id} value={`warehouse:${w.id}`}>
                            Warehouse: {w.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>

                <div className="field">
                  <label>Supplier / Vendor Name</label>
                  <input
                    type="text"
                    placeholder="e.g. TotalEnergies, Al-Buraq"
                    value={newRestockSupplier}
                    onChange={(e) => setNewRestockSupplier(e.target.value)}
                  />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Unit Cost Price (ETB)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="e.g. 150.00"
                    value={newRestockCost}
                    onChange={(e) => setNewRestockCost(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Payment Method</label>
                  <select
                    value={newRestockPayment}
                    onChange={(e) => setNewRestockPayment(e.target.value)}
                  >
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Telebirr">Telebirr</option>
                    <option value="Credit">Credit / Account Payable</option>
                    <option value="Consignment">Consignment</option>
                  </select>
                </div>
              </div>

              <div className="field">
                <label>Notes / Memo</label>
                <input
                  type="text"
                  placeholder="Optional delivery note or invoice ref"
                  value={newRestockNotes}
                  onChange={(e) => setNewRestockNotes(e.target.value)}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setActiveModal('restockList')}
                  disabled={isSavingRestock}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-solid"
                  disabled={isSavingRestock}
                >
                  <Check className="w-4 h-4" />
                  <span>{isSavingRestock ? 'Recording...' : 'Stock In Item'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  )
}
export default DashboardPage
