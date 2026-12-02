import { useMemo, useState, useEffect, useCallback } from 'react'
import { useTenant } from '../context/TenantContext'

export function useNotificationsFeed() {
  const {
    clientId,
    pendingApprovals = [],
    products = [],
    stores = [],
    warehouses = [],
    sales = [],
    auditLogs = [],
    enterpriseSettings = {},
  } = useTenant()

  const storageKey = `omestock_read_notifications_${clientId || 'default'}`

  const [readIds, setReadIds] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      return saved ? new Set(JSON.parse(saved)) : new Set()
    } catch {
      return new Set()
    }
  })

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      setReadIds(saved ? new Set(JSON.parse(saved)) : new Set())
    } catch {
      setReadIds(new Set())
    }
  }, [storageKey])

  const persistReadIds = useCallback(
    (nextSet) => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(Array.from(nextSet).slice(-300)))
      } catch {}
    },
    [storageKey]
  )

  const markAsRead = useCallback(
    (id) => {
      setReadIds((prev) => {
        if (prev.has(id)) return prev
        const next = new Set(prev)
        next.add(id)
        persistReadIds(next)
        return next
      })
    },
    [persistReadIds]
  )

  const notifications = useMemo(() => {
    const items = []
    const defaultThreshold = Number(enterpriseSettings?.defaultLowStockThreshold ?? 5)

    // 1. Pending Approvals
    if (enterpriseSettings?.notifyOnApprovalRequest !== false) {
      pendingApprovals.forEach((req) => {
        const itemCount = req.items?.length || 0
        items.push({
          id: `approval_${req.id}`,
          category: 'approvals',
          title:
            req.type === 'transfer'
              ? `Transfer Request: ${req.sourceLocationName || 'Warehouse'} → ${req.destinationLocationName || 'Store'}`
              : `Direct Purchase Request → ${req.destinationLocationName || 'Store'}`,
          description: `Requested by ${req.requestedByName || 'Staff'} • ${itemCount} item${itemCount === 1 ? '' : 's'}`,
          timestamp: req.createdAt || new Date().toISOString(),
          variant: 'warning',
          actionable: true,
          route: '/notifications',
          actionLabel: 'Review',
          raw: req,
        })
      })
    }

    // 2. Low Stock & Out of Stock Alerts
    if (enterpriseSettings?.notifyOnLowStock !== false) {
      products.forEach((p) => {
        let totalQty = 0
        stores.forEach((s) => {
          totalQty += Number(s.stock?.[p.id] || 0)
        })
        warehouses.forEach((w) => {
          totalQty += Number(w.stock?.[p.id] || 0)
        })
        const threshold = Number(p.minStockThreshold ?? defaultThreshold)
        if (totalQty <= threshold) {
          items.push({
            id: `stock_${p.id}_${totalQty}`,
            category: 'low_stock',
            title: totalQty === 0 ? `Out of Stock: ${p.name}` : `Low Stock: ${p.name}`,
            description: `${totalQty} ${p.unit || 'units'} remaining (Min: ${threshold})`,
            timestamp: p.createdAt || new Date().toISOString(),
            variant: totalQty === 0 ? 'danger' : 'warning',
            route: '/inventory',
            actionLabel: 'View Stock',
          })
        }
      })
    }

    // 3. Unpaid Credit Sales
    sales
      .filter((s) => s.paymentStatus === 'Unpaid')
      .slice(0, 20)
      .forEach((s) => {
        items.push({
          id: `unpaid_${s.id || s._id}`,
          category: 'unpaid',
          title: `Unpaid Credit: ${s.customerName || 'Walk-in Customer'}`,
          description: `Receipt ${s.receiptNumber || ''} • ${Number(s.total || 0).toLocaleString()} ETB`,
          timestamp: s.createdAt || new Date().toISOString(),
          variant: 'danger',
          route: '/unpaid-sales',
          actionLabel: 'Settle',
        })
      })

    // 4. Activity (Item Edited & Completed Sales)
    auditLogs.slice(0, 40).forEach((log) => {
      const isEdit =
        log.action === 'PRODUCT_UPDATED' ||
        log.action === 'STOCK_ADJUSTED' ||
        log.action === 'RESTOCK_RECORDED'
      const isSale = log.action === 'SALE_RECORDED'

      if (isEdit && enterpriseSettings?.notifyOnItemEdited !== false) {
        items.push({
          id: `audit_${log.id || log._id}`,
          category: 'activity',
          title: log.target ? `Edited: ${log.target}` : 'Inventory Updated',
          description: `${log.actorName || 'Staff'} • ${log.description || ''}`,
          timestamp: log.timestamp || new Date().toISOString(),
          variant: 'default',
          route: '/audit-trail',
          actionLabel: 'Audit Log',
        })
      } else if (isSale && enterpriseSettings?.notifyOnSaleRecorded) {
        items.push({
          id: `audit_${log.id || log._id}`,
          category: 'activity',
          title: `Sale Completed`,
          description: `${log.actorName || 'Staff'} • ${log.description || ''}`,
          timestamp: log.timestamp || new Date().toISOString(),
          variant: 'success',
          route: '/history',
          actionLabel: 'View Sale',
        })
      }
    })

    return items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
  }, [pendingApprovals, products, stores, warehouses, sales, auditLogs, enterpriseSettings])

  const markAllAsRead = useCallback(() => {
    const next = new Set(readIds)
    notifications.forEach((n) => {
      if (n.category !== 'approvals') {
        next.add(n.id)
      }
    })
    setReadIds(next)
    persistReadIds(next)
  }, [notifications, readIds, persistReadIds])

  const isUnread = useCallback(
    (item) => {
      if (item.category === 'approvals') return true
      return !readIds.has(item.id)
    },
    [readIds]
  )

  const unreadCount = useMemo(
    () => notifications.filter((n) => isUnread(n)).length,
    [notifications, isUnread]
  )

  return {
    notifications,
    unreadCount,
    isUnread,
    markAsRead,
    markAllAsRead,
  }
}
