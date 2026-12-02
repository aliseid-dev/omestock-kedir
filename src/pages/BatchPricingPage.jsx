import React, { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Search,
  Calendar,
  Boxes,
  CheckCircle2,
  AlertTriangle,
  Lock,
  RefreshCw,
  Check,
  Tag,
} from 'lucide-react'
import { useTenant } from '../context/TenantContext'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { formatCurrency } from '../lib/utils'

export function BatchPricingPage() {
  const navigate = useNavigate()
  const { isOwner } = useAuth()
  const { toast } = useToast()
  const {
    stockBatches = [],
    pendingCostBatches = [],
    batchesBackendReady,
    products = [],
    updateBatchPrices,
    seedInitialBatches,
  } = useTenant()

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('pending') // 'pending' | 'all'
  const [groupBy, setGroupBy] = useState('item') // 'item' | 'date'
  const [editedPrices, setEditedPrices] = useState({})
  const [groupSamePriceInputs, setGroupSamePriceInputs] = useState({})
  const [saving, setSaving] = useState(false)
  const [seeding, setSeeding] = useState(false)

  // Map productId -> product info & last known cost
  const productMap = useMemo(() => {
    const map = new Map()
    ;(products || []).forEach((p) => {
      map.set(p.id, p)
    })
    return map
  }, [products])

  const lastKnownCostMap = useMemo(() => {
    const map = new Map()
    ;(products || []).forEach((p) => {
      if (Number(p.costPrice) > 0) map.set(p.id, Number(p.costPrice))
    })
    ;(stockBatches || []).forEach((b) => {
      if (b.costStatus === 'priced' && Number(b.costPerUnit) > 0 && !map.has(b.productId)) {
        map.set(b.productId, Number(b.costPerUnit))
      }
    })
    return map
  }, [products, stockBatches])

  // Filter batches by status and search query
  const filteredBatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return (stockBatches || []).filter((b) => {
      if (statusFilter === 'pending' && b.costStatus !== 'pending_cost') return false
      if (!q) return true
      return (
        (b.productName || '').toLowerCase().includes(q) ||
        (b.productCode || '').toLowerCase().includes(q) ||
        (b.locationName || '').toLowerCase().includes(q) ||
        (b.date || '').toLowerCase().includes(q) ||
        (b.recordedBy || '').toLowerCase().includes(q)
      )
    })
  }, [stockBatches, statusFilter, searchQuery])

  // Group by Item
  const groupedByItem = useMemo(() => {
    const groups = new Map()
    filteredBatches.forEach((b) => {
      const key = b.productId
      if (!groups.has(key)) {
        const prod = productMap.get(b.productId)
        groups.set(key, {
          productId: b.productId,
          productName: b.productName || prod?.name || 'Product',
          productCode: b.productCode || prod?.code || '',
          sellingPrice: prod?.sellingPrice || 0,
          batches: [],
        })
      }
      groups.get(key).batches.push(b)
    })
    // Sort batches oldest first (FIFO) within each item group
    groups.forEach((g) => {
      g.batches.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''))
    })
    return Array.from(groups.values())
  }, [filteredBatches, productMap])

  // Group by Restock Date
  const groupedByDate = useMemo(() => {
    const groups = new Map()
    filteredBatches.forEach((b) => {
      const key = b.date || 'Unknown Date'
      if (!groups.has(key)) {
        groups.set(key, {
          date: key,
          batches: [],
        })
      }
      groups.get(key).batches.push(b)
    })
    return Array.from(groups.values()).sort((a, b) => b.date.localeCompare(a.date))
  }, [filteredBatches])

  // Compute pending/modified updates ready to save
  const dirtyUpdates = useMemo(() => {
    const updates = []
    ;(stockBatches || []).forEach((b) => {
      if (!(b._id in editedPrices)) return
      const raw = editedPrices[b._id]
      if (raw === '' || raw === undefined) return
      const num = Number(raw)
      if (!(num > 0)) return
      if (b.costStatus === 'priced' && Number(b.costPerUnit) === num) return
      updates.push({ batchId: b._id, costPerUnit: num })
    })
    return updates
  }, [stockBatches, editedPrices])

  if (!isOwner) {
    return (
      <div className="py-16 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-subtle text-ink-secondary flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-base font-bold text-ink-primary">Owner Access Only</h1>
        <p className="text-xs text-ink-secondary">Only the business owner can view and set batch purchase prices.</p>
        <Link
          to="/pos"
          className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:opacity-90"
        >
          Back to POS
        </Link>
      </div>
    )
  }

  const handleApplySamePriceToGroup = (productId, batches) => {
    const raw = groupSamePriceInputs[productId]
    const num = Number(raw)
    if (!(num > 0)) {
      toast.warning('Enter a Price', 'Type a valid unit cost before applying to the group.')
      return
    }
    const next = { ...editedPrices }
    batches.forEach((b) => {
      // If pending filter is active, or all batches in group: fill all shown batches in this group
      next[b._id] = String(num)
    })
    setEditedPrices(next)
    toast.info('Applied to Group', `Filled ${batches.length} batch(es) with ${formatCurrency(num)} — click Save Prices to confirm.`)
  }

  const handleSaveAll = async (e) => {
    e.preventDefault()
    if (dirtyUpdates.length === 0) return
    setSaving(true)
    try {
      const res = await updateBatchPrices(dirtyUpdates)
      setEditedPrices({})
      setGroupSamePriceInputs({})
      toast.success(
        'Batch Prices Saved',
        `Updated ${res?.updatedBatches || dirtyUpdates.length} batch(es) and recalculated ${res?.backfilledSales || 0} past sale(s).`
      )
    } catch (err) {
      toast.error('Save Failed', err?.message || 'Could not save batch prices.')
    } finally {
      setSaving(false)
    }
  }

  const handleSeedOpening = async () => {
    setSeeding(true)
    try {
      const res = await seedInitialBatches()
      toast.success('Opening Stock Synced', `Created ${res?.createdCount || 0} opening batch(es).`)
    } catch (err) {
      toast.error('Sync Failed', err?.message || 'Could not sync opening stock.')
    } finally {
      setSeeding(false)
    }
  }

  const renderBatchRow = (batch, showItemTitle = false) => {
    const isEdited = batch._id in editedPrices
    const displayVal = isEdited
      ? String(editedPrices[batch._id] ?? '')
      : batch.costStatus === 'priced' && batch.costPerUnit
      ? String(batch.costPerUnit)
      : ''
    const numVal = Number(displayVal) || 0
    const batchTotal = numVal > 0 ? numVal * batch.initialQty : 0
    const soldAlready = Math.max(0, batch.initialQty - batch.remainingQty)
    const lastKnown = lastKnownCostMap.get(batch.productId)

    return (
      <div
        key={batch._id}
        className="py-3.5 px-4 sm:px-5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface hover:bg-subtle/50 transition-colors"
      >
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {showItemTitle && (
              <span className="text-xs sm:text-sm font-bold text-ink-primary">
                {batch.productName}
              </span>
            )}
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-primary tabular-nums">
              <Calendar className="w-3.5 h-3.5 text-ink-muted" />
              {batch.date}
            </span>
            <span className="text-[11px] text-ink-secondary">
              {batch.locationType === 'opening'
                ? `Opening Stock · ${batch.recordedBy || 'Initial Setup'}`
                : `${batch.locationName || 'Inventory'} · Restocked by ${batch.recordedBy || 'Staff'}`}
            </span>
            {batch.costStatus === 'pending_cost' ? (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-status-warning-bg text-status-warning-text">
                Needs Price
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-status-success-bg text-status-success-text">
                Priced
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-ink-muted tabular-nums">
            <span>
              Arrived: <strong className="text-ink-primary">{batch.initialQty}</strong>
            </span>
            <span>
              Remaining: <strong className="text-ink-primary">{batch.remainingQty}</strong>
            </span>
            {soldAlready > 0 && (
              <span className="text-status-warning-text font-semibold">
                {soldAlready} already sold (auto-updates profit)
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">
          {lastKnown && batch.costStatus === 'pending_cost' && (
            <button
              type="button"
              onClick={() =>
                setEditedPrices((prev) => ({ ...prev, [batch._id]: String(lastKnown) }))
              }
              className="px-2.5 py-1.5 rounded-lg bg-subtle text-[11px] font-semibold text-ink-primary hover:bg-app tabular-nums cursor-pointer"
              title="Use last known purchase price"
            >
              Last: {lastKnown.toLocaleString()} ETB
            </button>
          )}

          <div className="relative">
            <input
              type="number"
              min="0"
              step="any"
              placeholder="0.00"
              value={displayVal}
              onChange={(e) =>
                setEditedPrices((prev) => ({ ...prev, [batch._id]: e.target.value }))
              }
              className="w-32 px-3 py-2 pr-10 text-right text-xs font-bold tabular-nums rounded-xl bg-app border border-border text-ink-primary focus:outline-none focus:border-accent"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-ink-muted">
              ETB
            </span>
          </div>

          <div className="w-24 text-right text-xs font-bold tabular-nums text-ink-secondary">
            {batchTotal > 0 ? formatCurrency(batchTotal) : '—'}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-5 pb-28 sm:pb-24 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="p-2 rounded-xl bg-surface border border-border text-ink-secondary hover:text-ink-primary cursor-pointer"
            aria-label="Back to Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-ink-primary tracking-tight flex items-center gap-2">
              <Tag className="w-5 h-5 text-status-success-text" />
              Batch Purchase Pricing
            </h1>
          
          </div>
        </div>

        <button
          type="button"
          onClick={handleSeedOpening}
          disabled={seeding}
          className="inline-flex items-center gap-1.5 self-start sm:self-auto px-3.5 py-2 rounded-xl bg-surface border border-border text-xs font-bold text-ink-primary hover:bg-subtle disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${seeding ? 'animate-spin' : ''}`} />
          <span>{seeding ? 'Syncing...' : 'Sync Opening Stock'}</span>
        </button>
      </div>

      {/* Backend Not Synced Notice */}
      {batchesBackendReady === false && (
        <div className="px-4 py-3 rounded-2xl border border-border bg-status-warning-bg text-status-warning-text text-xs font-medium flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            Convex backend functions for batches are not deployed yet. Run <code className="font-mono font-bold">npx convex dev</code> (or <code className="font-mono font-bold">npx convex deploy</code>) in your terminal, then refresh.
          </span>
        </div>
      )}

      {/* Controls Bar: Search + Status Filter + Group By */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by item name, SKU, date (YYYY-MM-DD), or staff..."
            className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-surface border border-border text-xs font-medium text-ink-primary focus:outline-none focus:border-accent"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Status Filter */}
          <div className="inline-flex items-center p-1 rounded-xl bg-subtle gap-1">
            <button
              type="button"
              onClick={() => setStatusFilter('pending')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                statusFilter === 'pending'
                  ? 'bg-surface text-ink-primary shadow-2xs'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              Needs Price ({pendingCostBatches.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                statusFilter === 'all'
                  ? 'bg-surface text-ink-primary shadow-2xs'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              All Batches ({stockBatches.length})
            </button>
          </div>

          {/* Group By Toggle */}
          <div className="inline-flex items-center p-1 rounded-xl bg-subtle gap-1">
            <button
              type="button"
              onClick={() => setGroupBy('item')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                groupBy === 'item'
                  ? 'bg-surface text-ink-primary shadow-2xs'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              <Boxes className="w-3.5 h-3.5" />
              <span>By Item</span>
            </button>
            <button
              type="button"
              onClick={() => setGroupBy('date')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                groupBy === 'date'
                  ? 'bg-surface text-ink-primary shadow-2xs'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>By Restock Date</span>
            </button>
          </div>
        </div>
      </div>

      {/* Groups Content */}
      <form onSubmit={handleSaveAll} className="space-y-5">
        {filteredBatches.length === 0 ? (
          <div className="bg-surface border border-border rounded-2xl py-14 px-6 text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 text-status-success-text mx-auto" />
            <p className="text-sm font-bold text-ink-primary">
              {statusFilter === 'pending'
                ? 'All restock batches have purchase prices!'
                : 'No batches match your search.'}
            </p>
            <p className="text-xs text-ink-secondary">
              {statusFilter === 'pending'
                ? 'Switch to "All Batches" above if you need to edit a previously entered price.'
                : 'Try clearing your search filter or click Sync Opening Stock.'}
            </p>
          </div>
        ) : groupBy === 'item' ? (
          groupedByItem.map((group) => {
            const pendingCount = group.batches.filter((b) => b.costStatus === 'pending_cost').length
            return (
              <div
                key={group.productId}
                className="bg-surface border border-border rounded-2xl overflow-hidden"
              >
                {/* Item Group Header + Same Price Control */}
                <div className="px-4 sm:px-5 py-3.5 bg-subtle flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-extrabold text-ink-primary">
                        {group.productName}
                      </h2>
                      {group.productCode && (
                        <span className="text-[11px] font-mono text-ink-muted tabular-nums">
                          {group.productCode}
                        </span>
                      )}
                      {pendingCount > 0 && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-status-warning-bg text-status-warning-text">
                          {pendingCount} unpriced
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Apply Same Price to All Batches in this Item Group */}
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="Same price for all..."
                      value={groupSamePriceInputs[group.productId] ?? ''}
                      onChange={(e) =>
                        setGroupSamePriceInputs((prev) => ({
                          ...prev,
                          [group.productId]: e.target.value,
                        }))
                      }
                      className="w-40 px-3 py-1.5 text-xs font-bold tabular-nums rounded-xl bg-surface border border-border text-ink-primary focus:outline-none focus:border-accent"
                    />
                    <button
                      type="button"
                      onClick={() => handleApplySamePriceToGroup(group.productId, group.batches)}
                      className="px-3 py-1.5 rounded-xl bg-surface text-xs font-bold text-ink-primary hover:bg-app cursor-pointer whitespace-nowrap"
                    >
                      Apply to All ({group.batches.length})
                    </button>
                  </div>
                </div>

                {/* Batches List (Oldest First) */}
                <div className="p-2 space-y-1">
                  {group.batches.map((b) => renderBatchRow(b, false))}
                </div>
              </div>
            )
          })
        ) : (
          groupedByDate.map((group) => (
            <div
              key={group.date}
              className="bg-surface border border-border rounded-2xl overflow-hidden"
            >
              <div className="px-4 sm:px-5 py-3 bg-subtle flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-ink-secondary" />
                  <h2 className="text-sm font-extrabold text-ink-primary tabular-nums">
                    Restock Date: {group.date}
                  </h2>
                </div>
                <span className="text-xs font-semibold text-ink-secondary tabular-nums">
                  {group.batches.length} batch{group.batches.length === 1 ? '' : 'es'}
                </span>
              </div>
              <div className="p-2 space-y-1">
                {group.batches.map((b) => renderBatchRow(b, true))}
              </div>
            </div>
          ))
        )}

        {/* Sticky Bottom Save Bar */}
        {dirtyUpdates.length > 0 && (
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-3xl bg-surface border border-border rounded-2xl px-5 py-3.5 shadow-lg flex items-center justify-between gap-4">
            <div className="text-xs font-semibold text-ink-primary tabular-nums">
              <strong>{dirtyUpdates.length}</strong> batch price{dirtyUpdates.length === 1 ? '' : 's'} ready to save
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setEditedPrices({})
                  setGroupSamePriceInputs({})
                }}
                className="px-3.5 py-2 rounded-xl bg-subtle border border-border text-xs font-bold text-ink-primary hover:bg-app cursor-pointer"
              >
                Discard
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{saving ? 'Saving...' : 'Save Prices'}</span>
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  )
}

export default BatchPricingPage
