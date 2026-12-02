import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Bell,
  ArrowLeft,
  CheckCircle,
  XCircle,
  Clock,
  ArrowRight,
  Package,
  ShoppingCart,
  Check,
  X,
  AlertTriangle,
  Banknote,
  Activity
} from 'lucide-react'
import { useTenant } from '../context/TenantContext'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useNotificationsFeed } from '../hooks/useNotificationsFeed'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card, CardContent } from '../components/ui/Card'

const FILTER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'approvals', label: 'Approvals' },
  { id: 'low_stock', label: 'Low Stock' },
  { id: 'unpaid', label: 'Unpaid' },
  { id: 'activity', label: 'Activity' },
]

export function NotificationsPage() {
  const navigate = useNavigate()
  const { isOwner, currentUser } = useAuth()
  const isOwnerUser = Boolean(currentUser?.role === 'owner' || (isOwner && currentUser?.role !== 'salesperson'))
  const { toast } = useToast()
  const {
    pendingApprovals = [],
    approvalHistory = [],
    approveApprovalRequest,
    rejectApprovalRequest,
    products = [],
  } = useTenant()

  const {
    notifications,
    unreadCount,
    isUnread,
    markAsRead,
    markAllAsRead,
  } = useNotificationsFeed()

  const [activeTab, setActiveTab] = useState('all')
  const [processingId, setProcessingId] = useState(null)
  const [rejectPromptId, setRejectPromptId] = useState(null)
  const [rejectReason, setRejectReason] = useState('')
  const [approvalConfigs, setApprovalConfigs] = useState({})

  const pendingCount = pendingApprovals?.length || 0
  const historyList = approvalHistory || []

  const getItemConfig = (reqId, it, idx) => {
    const itemKey = `${reqId}_${it.productId || idx}`
    if (approvalConfigs[itemKey]) return approvalConfigs[itemKey]

    const matchedProd = products?.find(
      (p) =>
        p.id === it.productId ||
        (it.productName && p.name?.toLowerCase().trim() === it.productName?.toLowerCase().trim())
    )
    const cost = it.costPerUnit || matchedProd?.costPrice || 0

    let defaultSellingPrice = it.sellingPrice
    if (
      !defaultSellingPrice ||
      (cost > 25 && defaultSellingPrice === 30) ||
      (cost > 0 && defaultSellingPrice <= cost)
    ) {
      defaultSellingPrice =
        matchedProd?.sellingPrice && matchedProd.sellingPrice > cost
          ? matchedProd.sellingPrice
          : cost > 0
          ? Math.round(cost * 1.25)
          : 3500
    }

    const defaultMinStock = it.minStockThreshold || matchedProd?.minStockThreshold || 5
    return {
      sellingPrice: defaultSellingPrice,
      minStockThreshold: defaultMinStock,
    }
  }

  const handleUpdateItemConfig = (reqId, it, idx, field, value) => {
    const itemKey = `${reqId}_${it.productId || idx}`
    const current = getItemConfig(reqId, it, idx)
    setApprovalConfigs((prev) => ({
      ...prev,
      [itemKey]: {
        ...current,
        [field]: value,
      },
    }))
  }

  const handleApprove = async (req) => {
    setProcessingId(req.id)
    try {
      const productConfigs = (req.items || []).map((it, idx) => {
        const cfg = getItemConfig(req.id, it, idx)
        return {
          productId: it.productId,
          sellingPrice: parseFloat(cfg.sellingPrice) || undefined,
          minStockThreshold: parseInt(cfg.minStockThreshold, 10) || undefined,
        }
      })

      await approveApprovalRequest(req.id, productConfigs)
      toast.success('Approved', 'Request approved and inventory updated.')
    } catch (err) {
      toast.error('Approval Failed', err?.message || 'Could not approve request.')
    } finally {
      setProcessingId(null)
    }
  }

  const handleReject = async (reqId) => {
    setProcessingId(reqId)
    try {
      await rejectApprovalRequest(reqId, rejectReason)
      setRejectPromptId(null)
      setRejectReason('')
      toast.info('Rejected', 'Request has been rejected.')
    } catch (err) {
      toast.error('Rejection Failed', err?.message || 'Could not reject request.')
    } finally {
      setProcessingId(null)
    }
  }

  const countsByTab = {
    all: notifications.length,
    approvals: notifications.filter((n) => n.category === 'approvals').length,
    low_stock: notifications.filter((n) => n.category === 'low_stock').length,
    unpaid: notifications.filter((n) => n.category === 'unpaid').length,
    activity: notifications.filter((n) => n.category === 'activity').length,
  }

  const nonApprovalItems = notifications.filter((n) => {
    if (n.category === 'approvals') return false
    if (activeTab === 'all') return true
    return n.category === activeTab
  })

  const showPendingApprovals = activeTab === 'all' || activeTab === 'approvals'

  return (
    <div className="space-y-4 sm:space-y-5 pb-36 sm:pb-12 px-1 sm:px-0 animate-in fade-in duration-200">
      {/* Top Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-8 h-8 rounded-full bg-subtle hover:bg-subtle active:scale-95 text-ink-secondary flex items-center justify-center border border-border transition-all cursor-pointer shrink-0"
            title="Go Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-black text-ink-primary flex items-center gap-2 truncate">
              <Bell className="w-4 h-4 sm:w-5 sm:h-5 text-ink-primary shrink-0" />
              <span>Notifications</span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-status-danger-bg text-status-danger-text text-xs font-bold tabular-nums">
                  {unreadCount} new
                </span>
              )}
            </h1>
            <p className="text-[11px] sm:text-xs text-ink-secondary font-medium hidden sm:block mt-0.5">
              Approvals, low-stock warnings, unpaid credit sales, and inventory activity.
            </p>
          </div>
        </div>

        {unreadCount > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={markAllAsRead}
            className="text-xs font-bold"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Mark all read</span>
          </Button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-subtle rounded-2xl border border-border overflow-x-auto">
        {FILTER_TABS.map((tab) => {
          const isActive = activeTab === tab.id
          const count = countsByTab[tab.id] || 0
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-2 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer min-h-[36px] shrink-0 ${
                isActive
                  ? 'bg-surface text-ink-primary border border-border'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              <span>{tab.label}</span>
              <span className="px-1.5 py-0.2 rounded-full bg-subtle text-ink-secondary font-bold text-[10px] tabular-nums">
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Pending Approvals Section */}
      {showPendingApprovals && pendingCount > 0 && (
        <div className="space-y-3">
          {pendingApprovals.map((req) => {
            const isTransfer = req.type === 'transfer'
            const isProcessing = processingId === req.id
            const isRejecting = rejectPromptId === req.id

            return (
              <div
                key={req.id}
                className="bg-surface rounded-2xl border border-border p-4 sm:p-5 space-y-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isTransfer
                          ? 'bg-subtle text-accent'
                          : 'bg-status-success-bg text-status-success-text'
                      }`}
                    >
                      {isTransfer ? <Package className="w-5 h-5" /> : <ShoppingCart className="w-5 h-5" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-sm font-bold text-ink-primary truncate">
                          {isTransfer ? 'Stock Transfer Request' : 'Direct Purchase Request'}
                        </h3>
                        <Badge variant="warning" className="text-[10px]">
                          Pending Approval
                        </Badge>
                      </div>
                      <p className="text-[11px] text-ink-secondary mt-0.5">
                        By <strong className="text-ink-primary">{req.requestedByName || 'Staff'}</strong> &bull;{' '}
                        {new Date(req.createdAt).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>

                  {req.totalCost > 0 && (
                    <div className="text-right shrink-0">
                      <span className="text-[10px] uppercase font-bold text-ink-muted block">Total Cost</span>
                      <span className="text-sm font-black text-ink-primary tabular-nums">
                        {Number(req.totalCost).toLocaleString()} ETB
                      </span>
                    </div>
                  )}
                </div>

                {/* Route */}
                <div className="p-2.5 bg-subtle rounded-xl border border-border flex items-center gap-2 text-xs font-semibold text-ink-primary">
                  {isTransfer && (
                    <>
                      <span>{req.sourceLocationName || 'Warehouse'}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-ink-muted" />
                    </>
                  )}
                  <span className="text-accent">{req.destinationLocationName || 'Store'}</span>
                </div>

                {/* Items */}
                <div className="space-y-2">
                  {(req.items || []).map((it, idx) => {
                    const cfg = getItemConfig(req.id, it, idx)
                    return (
                      <div
                        key={idx}
                        className="p-3 bg-subtle rounded-xl border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-bold text-xs text-ink-primary truncate">{it.productName}</span>
                          <span className="px-2 py-0.5 rounded-full bg-status-success-bg text-status-success-text text-[11px] font-bold tabular-nums shrink-0">
                            +{it.quantity} {it.unit || 'pcs'}
                          </span>
                        </div>

                        {!isTransfer && isOwnerUser && (
                          <div className="flex items-center gap-2">
                            <label className="text-[11px] text-ink-secondary flex items-center gap-1">
                              <span>Sell:</span>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={cfg.sellingPrice}
                                onChange={(e) =>
                                  handleUpdateItemConfig(req.id, it, idx, 'sellingPrice', e.target.value)
                                }
                                className="w-24 px-2 py-1 text-xs bg-surface border border-border rounded-lg text-ink-primary font-bold tabular-nums"
                              />
                            </label>
                            <label className="text-[11px] text-ink-secondary flex items-center gap-1">
                              <span>Min:</span>
                              <input
                                type="number"
                                min="0"
                                value={cfg.minStockThreshold}
                                onChange={(e) =>
                                  handleUpdateItemConfig(req.id, it, idx, 'minStockThreshold', e.target.value)
                                }
                                className="w-16 px-2 py-1 text-xs bg-surface border border-border rounded-lg text-ink-primary font-bold tabular-nums"
                              />
                            </label>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>

                {/* Approve / Reject Actions */}
                {isOwnerUser && (
                  isRejecting ? (
                    <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-border">
                      <input
                        type="text"
                        placeholder="Optional rejection reason..."
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        className="flex-1 text-xs px-3 py-2 bg-subtle border border-border rounded-xl text-ink-primary"
                      />
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setRejectPromptId(null)
                            setRejectReason('')
                          }}
                        >
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={isProcessing}
                          onClick={() => handleReject(req.id)}
                        >
                          Confirm Reject
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isProcessing}
                        onClick={() => setRejectPromptId(req.id)}
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={isProcessing}
                        onClick={() => handleApprove(req)}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{isProcessing ? 'Processing...' : 'Approve'}</span>
                      </Button>
                    </div>
                  )
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Unified Feed Cards (Low Stock, Unpaid, Activity) */}
      {nonApprovalItems.length > 0 && (
        <div className="bg-surface rounded-2xl border border-border divide-y divide-border overflow-hidden">
          {nonApprovalItems.map((item) => {
            const unread = isUnread(item)
            const Icon =
              item.category === 'low_stock'
                ? AlertTriangle
                : item.category === 'unpaid'
                ? Banknote
                : Activity

            const badgeClass =
              item.variant === 'danger'
                ? 'bg-status-danger-bg text-status-danger-text'
                : item.variant === 'warning'
                ? 'bg-status-warning-bg text-status-warning-text'
                : item.variant === 'success'
                ? 'bg-status-success-bg text-status-success-text'
                : 'bg-subtle text-ink-secondary'

            return (
              <div
                key={item.id}
                onClick={() => markAsRead(item.id)}
                className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                  unread ? 'bg-subtle/40' : 'hover:bg-subtle/30'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${badgeClass}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-xs sm:text-sm font-bold text-ink-primary truncate">{item.title}</p>
                      {unread && <span className="w-2 h-2 rounded-full bg-accent shrink-0" />}
                    </div>
                    <p className="text-xs text-ink-secondary mt-0.5 tabular-nums">{item.description}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <span className="text-[11px] text-ink-muted tabular-nums">
                    {new Date(item.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                  </span>
                  {item.route && (
                    <Link
                      to={item.route}
                      onClick={() => markAsRead(item.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-surface border border-border hover:bg-subtle text-xs font-bold text-ink-primary transition-colors"
                    >
                      <span>{item.actionLabel || 'Open'}</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Empty State */}
      {(!showPendingApprovals || pendingCount === 0) && nonApprovalItems.length === 0 && (
        <Card className="border border-border bg-surface">
          <CardContent className="py-12 text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-status-success-bg text-status-success-text flex items-center justify-center mx-auto">
              <CheckCircle className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-ink-primary text-sm">You&apos;re all caught up</h3>
            <p className="text-xs text-ink-secondary">
              No notifications in this view.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Past Approval History under Approvals Tab */}
      {activeTab === 'approvals' && historyList.length > 0 && (
        <div className="space-y-2.5 pt-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-ink-muted px-1">
            Approval History ({historyList.length})
          </h2>
          <div className="bg-surface rounded-2xl border border-border divide-y divide-border overflow-hidden">
            {historyList.slice(0, 20).map((req) => (
              <div key={req.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  {req.status === 'approved' ? (
                    <CheckCircle className="w-4 h-4 text-status-success-text shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-status-danger-text shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="font-bold text-ink-primary truncate">
                      {req.type === 'transfer' ? 'Transfer' : 'Direct Purchase'} &bull;{' '}
                      {req.destinationLocationName || 'Store'}
                    </p>
                    <p className="text-[11px] text-ink-secondary">
                      {req.requestedByName || 'Staff'} &bull;{' '}
                      {new Date(req.reviewedAt || req.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <Badge variant={req.status === 'approved' ? 'success' : 'danger'}>
                  {req.status === 'approved' ? 'Approved' : 'Rejected'}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
