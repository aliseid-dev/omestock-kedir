import React, { useState } from 'react'
import {
  Users,
  UserPlus,
  Shield,
  Percent,
  CheckCircle2,
  XCircle,
  Edit2,
  Lock,
  KeyRound,
  Copy,
  Check,
  Clock,
  ClockAlert,
  UserCheck,
  UserX,
  AlertCircle,
  Store,
  Coins,
  History,
  Receipt,
  Wallet,
  CreditCard,
  Building,
  ArrowRight
} from 'lucide-react'
import { useTenant } from '../context/TenantContext'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { Modal } from '../components/ui/Modal'
import { formatCurrency } from '../lib/utils'

export function StaffPage() {
  const {
    staff,
    stores,
    sales,
    saveStaffMember,
    companyCode,
    approveStaffMember,
    rejectStaffMember,
    commissionSettlements,
    getStaffCommissionStats,
    settleStaffCommission,
    commissionsEnabled,
  } = useTenant()
  const { isOwner, currentUser } = useAuth()
  const { toast } = useToast()

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingStaff, setEditingStaff] = useState(null)
  const [copiedCode, setCopiedCode] = useState(false)
  const [processingId, setProcessingId] = useState(null)
  const [assignedStores, setAssignedStores] = useState({})

  // Commission Settlement & Payout states
  const [settleModalOpen, setSettleModalOpen] = useState(false)
  const [selectedStaffForSettlement, setSelectedStaffForSettlement] = useState(null)
  const [payoutMethod, setPayoutMethod] = useState('Cash')
  const [bankProvider, setBankProvider] = useState('Commercial Bank of Ethiopia (CBE)')
  const [reference, setReference] = useState('')
  const [notes, setNotes] = useState('')
  const [settlingInProgress, setSettlingInProgress] = useState(false)
  const [historyModalOpen, setHistoryModalOpen] = useState(false)

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: 'salesperson',
    status: 'approved',
    storeId: stores[0]?.id || '',
    passcode: '1234',
    active: true,
    allowCreditSales: true,
    canManageStock: false,
    canManageStaff: false,
  })

  // Strict Owner Guard: If not owner, show Access Denied
  if (!isOwner) {
    return (
      <div className="max-w-md mx-auto my-12 text-center space-y-4 p-6 sm:p-8 bg-surface rounded-2xl border border-border shadow-xs">
        <div className="w-12 h-12 rounded-full bg-status-danger-bg text-status-danger-text flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-ink-primary">Restricted Access</h2>
        <p className="text-xs text-ink-secondary">
          Staff management and commission adjustments are strictly restricted to Business Owners and Administrators. Please switch to an authorized account to manage staff.
        </p>
      </div>
    )
  }

  const handleCopyCode = () => {
    if (!companyCode) return
    navigator.clipboard.writeText(companyCode)
    setCopiedCode(true)
    toast.info('Code Copied', 'Company invitation code copied to clipboard.')
    setTimeout(() => setCopiedCode(false), 2000)
  }

  const handleOpenAdd = () => {
    setEditingStaff(null)
    setFormData({
      name: '',
      email: '',
      role: 'salesperson',
      status: 'approved',
      storeId: stores[0]?.id || '',
      passcode: '1234',
      active: true,
      allowCreditSales: true,
      canManageStock: false,
      canManageStaff: false,
    })
    setIsModalOpen(true)
  }

  const handleOpenEdit = (member) => {
    setEditingStaff(member)
    const isOwnerOrAdmin = member.role === 'owner' || member.role === 'admin'
    setFormData({
      name: member.name || '',
      email: member.email || '',
      role: member.role || 'salesperson',
      status: member.status || (member.active ? 'approved' : 'pending'),
      storeId: member.storeId || stores[0]?.id || '',
      passcode: member.passcode || '1234',
      active: member.active ?? true,
      allowCreditSales: member.allowCreditSales ?? true,
      canManageStock: member.canManageStock ?? isOwnerOrAdmin,
      canManageStaff: member.canManageStaff ?? isOwnerOrAdmin,
    })
    setIsModalOpen(true)
  }

  const handleToggleStatus = (member) => {
    const nextActive = !member.active
    saveStaffMember({ ...member, active: nextActive, status: nextActive ? 'approved' : 'rejected' }, currentUser)
    toast.success('Status Updated', `${member.name} is now ${nextActive ? 'Active' : 'Deactivated'}.`)
  }

  const handleApprove = async (memberId) => {
    setProcessingId(memberId)
    try {
      const chosenStoreId = assignedStores[memberId] || stores[0]?.id || null
      const stObj = stores.find(s => s.id === chosenStoreId)
      const member = staff.find(s => s.id === memberId)
      await approveStaffMember(memberId, chosenStoreId)
      toast.success(
        'Staff Approved',
        `${member?.name || 'Staff member'} approved and assigned to ${stObj?.name || 'store'}.`
      )
    } catch (err) {
      console.error(err)
      toast.error('Approval Failed', 'Could not approve staff member.')
    } finally {
      setProcessingId(null)
    }
  }

  const handleReject = async (memberId) => {
    setProcessingId(memberId)
    try {
      const member = staff.find(s => s.id === memberId)
      await rejectStaffMember(memberId)
      toast.info('Request Rejected', `Staff request for ${member?.name || 'member'} was rejected.`)
    } catch (err) {
      console.error(err)
      toast.error('Action Failed', 'Could not reject staff member.')
    } finally {
      setProcessingId(null)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const isOwnerOrAdmin = formData.role === 'owner' || formData.role === 'admin'
    await saveStaffMember(
      {
        ...(editingStaff ? editingStaff : {}),
        name: formData.name,
        email: editingStaff?.email || formData.email,
        role: formData.role,
        status: formData.status,
        storeId: isOwnerOrAdmin ? null : formData.storeId,
        passcode: formData.passcode || '1234',
        active: formData.status === 'approved' ? (formData.active ?? true) : false,
        allowCreditSales: isOwnerOrAdmin ? true : (formData.allowCreditSales ?? true),
        canManageStock: isOwnerOrAdmin ? true : Boolean(formData.canManageStock),
        canManageStaff: isOwnerOrAdmin ? true : Boolean(formData.canManageStaff),
      },
      currentUser
    )
    setIsModalOpen(false)
    toast.success(
      editingStaff ? 'Staff Updated' : 'Staff Added',
      `Saved profile and permissions for ${formData.name}.`
    )
  }

  // Filter pending staff awaiting owner approval
  const pendingStaff = staff.filter(
    s => s.status === 'pending' || (s.role === 'salesperson' && s.active === false && s.status !== 'approved' && s.status !== 'rejected')
  )

  // Unpaid sales for the staff member currently being edited
  const editingStaffUnpaidSales = editingStaff && sales
    ? sales.filter(s => (s.salespersonId === editingStaff.id || s.salespersonId === editingStaff.userId || s.salespersonName === editingStaff.name) && s.paymentMethod === 'Credit' && s.paymentStatus === 'Unpaid')
    : []
  const editingStaffUnpaidTotal = editingStaffUnpaidSales.reduce((sum, s) => sum + (s.totalAmount || 0), 0)

  // Commission Settlement Handlers
  const handleOpenSettle = (member) => {
    const stats = getStaffCommissionStats ? getStaffCommissionStats(member) : null
    if (!stats || stats.unsettledAmount <= 0) {
      toast.info('No Unsettled Commissions', `${member.name} has no pending commission balance to settle.`)
      return
    }
    setSelectedStaffForSettlement({ member, stats })
    setPayoutMethod('Cash')
    setBankProvider('Commercial Bank of Ethiopia (CBE)')
    setReference('')
    setNotes(`Commission payout for ${stats.unsettledSales.length} sales`)
    setSettleModalOpen(true)
  }

  const handleConfirmSettle = async (e) => {
    e.preventDefault()
    if (!selectedStaffForSettlement) return
    const { member, stats } = selectedStaffForSettlement
    setSettlingInProgress(true)
    try {
      await settleStaffCommission({
        staffId: member.id || member._id || member.userId,
        staffName: member.name,
        amount: stats.unsettledAmount,
        paymentMethod: payoutMethod,
        bankProvider: payoutMethod === 'Cash' ? null : bankProvider,
        reference: reference.trim() || null,
        notes: notes.trim() || null,
      })
      toast.success(
        'Commission Settled & Cleared',
        `Settled ${formatCurrency(stats.unsettledAmount)} for ${member.name}. Balance cleared to 0 ETB.`
      )
      setSettleModalOpen(false)
      setSelectedStaffForSettlement(null)
    } catch (err) {
      console.error('Failed to settle commission:', err)
      toast.error('Settlement Failed', err?.message || 'Could not settle commission.')
    } finally {
      setSettlingInProgress(false)
    }
  }

  // Aggregate Commission Metrics
  const staffCommissionList = staff.map((member) => ({
    member,
    stats: getStaffCommissionStats
      ? getStaffCommissionStats(member)
      : { unsettledAmount: 0, unsettledSales: [], settledAmount: 0, settlements: [], totalEarned: 0 },
  }))

  const totalUnsettledCommissions = staffCommissionList.reduce(
    (sum, item) => sum + (item.stats.unsettledAmount || 0),
    0
  )
  const totalSettledCommissions = (commissionSettlements || []).reduce(
    (sum, cs) => sum + (cs.amount || 0),
    0
  )
  const salesStaffCount = staff.filter((s) => s.role === 'salesperson').length

  return (
    <div className="space-y-4 sm:space-y-6 pb-36 sm:pb-12 animate-in fade-in duration-200">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink-primary flex items-center gap-2">
            <Users className="w-5 h-5 sm:w-6 sm:h-6 text-ink-primary" />
            {commissionsEnabled ? 'Staff & Commission Control' : 'Staff Management'}
          </h1>
          <p className="text-xs text-ink-secondary mt-0.5">
            {commissionsEnabled
              ? 'Manage sales team roles, store assignments, and settle accumulated staff sales commissions'
              : 'Manage sales team roles, store assignments, and staff access permissions'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {commissionsEnabled && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setHistoryModalOpen(true)}
              className="flex items-center gap-1.5 text-xs font-bold border-border hover:bg-subtle text-ink-secondary rounded-xl"
            >
              <History className="w-3.5 h-3.5 text-ink-secondary" />
              <span>Payout History ({commissionSettlements?.length || 0})</span>
            </Button>
          )}

          <Button
            size="sm"
            variant="primary"
            onClick={handleCopyCode}
            className="flex items-center gap-1.5 text-xs font-bold rounded-xl"
          >
            {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedCode ? 'Code Copied!' : `Invite Code: ${companyCode || '...'}`}</span>
          </Button>
        </div>
      </div>

      {/* Commission & Team Summary Cards */}
      {commissionsEnabled && (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Pending Payouts Card */}
        <div className="bg-surface rounded-2xl border border-border p-4 shadow-2xs flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              Pending Commissions
            </div>
            <div className="text-lg sm:text-xl font-extrabold text-ink-primary mt-1">
              {formatCurrency(totalUnsettledCommissions)}
            </div>
            <div className="text-[11px] text-status-success-text font-semibold mt-0.5 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-primary"></span>
              Awaiting owner settlement
            </div>
            {totalUnsettledCommissions > 0 && (
              <button
                type="button"
                onClick={() => {
                  const staffToSettle = staffCommissionList.find(item => item.stats.unsettledAmount > 0)?.member
                  if (staffToSettle) handleOpenSettle(staffToSettle)
                }}
                className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary hover:bg-primary text-primary-foreground text-xs font-bold shadow-2xs cursor-pointer transition-all active:scale-95"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>Settle Commission Now</span>
              </button>
            )}
          </div>
          <div className="w-11 h-11 rounded-xl bg-status-warning-bg text-status-warning-text flex items-center justify-center shrink-0 border border-border self-start">
            <Coins className="w-5 h-5" />
          </div>
        </div>

        {/* Settled History Card */}
        <div className="bg-surface rounded-2xl border border-border p-4 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              Total Settled (Paid Out)
            </div>
            <div className="text-lg sm:text-xl font-extrabold text-ink-primary mt-1">
              {formatCurrency(totalSettledCommissions)}
            </div>
            <div className="text-[11px] text-ink-secondary font-medium mt-0.5">
              Across {(commissionSettlements || []).length} past settlements
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-subtle text-ink-primary flex items-center justify-center shrink-0 border border-border">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        {/* Active Sales Staff Card */}
        <div className="bg-surface rounded-2xl border border-border p-4 shadow-2xs flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              Active Sales Staff
            </div>
            <div className="text-lg sm:text-xl font-extrabold text-ink-primary mt-1">
              {salesStaffCount} Salespeople
            </div>
            <div className="text-[11px] text-ink-secondary font-medium mt-0.5">
              {staff.length} total users in organization
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-subtle text-accent flex items-center justify-center shrink-0 border border-border">
            <Users className="w-5 h-5" />
          </div>
        </div>
      </div>
      )}

    

      {/* Pending Approval Requests Section */}
      {pendingStaff.length > 0 && (
        <div className="bg-surface rounded-3xl border border-border shadow-xs overflow-hidden">
          {/* Header Strip */}
          <div className="bg-status-warning-text/10 px-4 sm:px-5 py-3 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-status-warning-text text-white flex items-center justify-center">
                <Clock className="w-3.5 h-3.5" />
              </div>
              <span className="text-xs font-black text-status-warning-text uppercase tracking-wider">
                Pending Staff Approvals
              </span>
            </div>
            <span className="text-[11px] font-bold text-status-warning-text bg-status-warning-bg px-2.5 py-0.5 rounded-full border border-border">
              {pendingStaff.length} Awaiting Review
            </span>
          </div>

          <div className="p-4 sm:p-5 space-y-4 divide-y divide-border">
            {pendingStaff.map((member, index) => {
              const selectedStoreId = assignedStores[member.id] || member.storeId || stores[0]?.id || ''
              const isProcessing = processingId === member.id

              return (
                <div
                  key={member.id}
                  className={`flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${index > 0 ? 'pt-4' : ''}`}
                >
                  {/* Left: Staff Identity */}
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-primary text-primary-foreground font-black text-sm flex items-center justify-center shrink-0 shadow-xs border border-primary">
                      {member.name?.slice(0, 2).toUpperCase() || 'SP'}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-extrabold text-ink-primary leading-snug">{member.name}</h4>
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-status-warning-text bg-status-warning-bg px-2 py-0.5 rounded-md border border-border">
                          <Clock className="w-3 h-3 text-status-warning-text" />
                          Pending Approval
                        </span>
                      </div>
                      <p className="text-xs text-ink-secondary font-medium mt-0.5">{member.email}</p>
                      <p className="text-[11px] text-ink-muted mt-0.5">
                        Registered: {member.createdAt ? new Date(member.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Recently'}
                      </p>
                    </div>
                  </div>

                  {/* Right: Store Assignment Tile & Action Buttons */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full lg:w-auto">
                    {/* Store Selector Tile */}
                    <div className="flex items-center gap-2.5 bg-subtle border border-border rounded-xl px-3 py-2 flex-1 sm:w-60 focus-within:border-border focus-within:bg-surface focus-within:ring-2 focus-within:ring-accent/20 transition-all">
                      <Store className="w-4 h-4 text-status-success-text shrink-0" />
                      <div className="flex-1 min-w-0">
                        <label className="block text-[9px] font-extrabold uppercase tracking-wider text-ink-muted leading-none mb-1">
                          Assign Store
                        </label>
                        <select
                          value={selectedStoreId}
                          onChange={(e) => setAssignedStores({ ...assignedStores, [member.id]: e.target.value })}
                          className="w-full bg-transparent text-xs font-bold text-ink-primary focus:outline-none cursor-pointer truncate"
                        >
                          {stores.map(s => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => handleReject(member.id)}
                        className="h-10 px-3.5 rounded-xl border border-border bg-status-danger-bg hover:bg-status-danger-bg text-status-danger-text active:scale-95 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                        title="Reject application"
                      >
                        <UserX className="w-4 h-4" />
                        <span>Reject</span>
                      </button>

                      <button
                        type="button"
                        disabled={isProcessing}
                        onClick={() => handleApprove(member.id)}
                        className="flex-1 sm:flex-initial h-10 px-4 rounded-xl bg-primary hover:bg-primary active:scale-95 text-primary-foreground font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer disabled:opacity-50"
                      >
                        <UserCheck className="w-4 h-4" />
                        <span>{isProcessing ? 'Approving...' : 'Approve & Assign'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Mobile Card List (< md) */}
      <div className="md:hidden space-y-2.5">
        {staff.map((member) => {
          const assignedStore = stores.find(s => s.id === member.storeId)
          const isPending = member.status === 'pending' || (member.role === 'salesperson' && member.active === false && member.status !== 'approved' && member.status !== 'rejected')
          const isRejected = member.status === 'rejected'
          const stats = getStaffCommissionStats ? getStaffCommissionStats(member) : { unsettledAmount: 0, unsettledSales: [], settledAmount: 0, settlements: [], totalEarned: 0 }

          return (
            <div
              key={member.id}
              className="bg-surface border border-border rounded-2xl p-3.5 shadow-2xs space-y-2.5"
            >
              <div className="flex items-center justify-between gap-3">
                {/* Left: Avatar + Info */}
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-primary text-primary-foreground font-black text-xs flex items-center justify-center shrink-0 uppercase shadow-2xs">
                    {member.name ? member.name.slice(0, 2).toUpperCase() : 'ST'}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-sm font-bold text-ink-primary truncate">{member.name}</h3>
                      {member.role === 'owner' ? (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-subtle text-ink-primary border border-border shrink-0">
                          👑 Owner
                        </span>
                      ) : member.role === 'admin' ? (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-subtle text-ink-primary border border-border shrink-0">
                          ⚡ Admin
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-subtle text-accent border border-border shrink-0">
                          👤 Salesperson
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-ink-muted truncate mt-0.5">{member.email}</p>
                    <div className="flex items-center gap-1 mt-1 text-[11px] text-ink-secondary font-medium">
                      <Store className="w-3 h-3 text-ink-muted shrink-0" />
                      <span className="truncate">{assignedStore ? assignedStore.name : 'All Locations'}</span>
                    </div>
                  </div>
                </div>

                {/* Right: Actions / Status */}
                <div className="flex items-center gap-2 shrink-0">
                  {isPending ? (
                    <button
                      onClick={() => handleApprove(member.id)}
                      disabled={processingId === member.id}
                      className="h-8 px-2.5 rounded-xl bg-primary hover:bg-primary text-primary-foreground font-bold text-[11px] flex items-center gap-1 shadow-2xs transition-all cursor-pointer"
                    >
                      <UserCheck className="w-3 h-3" />
                      <span>Approve</span>
                    </button>
                  ) : isRejected ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-status-danger-text bg-status-danger-bg px-2.5 py-1 rounded-xl border border-border">
                      <XCircle className="w-3 h-3 text-status-danger-text" /> Rejected
                    </span>
                  ) : member.role !== 'owner' ? (
                    <button
                      onClick={() => handleToggleStatus(member)}
                      className="touch-manipulation cursor-pointer"
                      title="Toggle active status"
                    >
                      {member.active ? (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-status-success-text bg-status-success-bg hover:bg-status-success-bg px-2.5 py-1.5 rounded-xl border border-border transition-colors">
                          <span className="w-1.5 h-1.5 rounded-full bg-primary"></span>
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-ink-secondary bg-subtle hover:bg-subtle px-2.5 py-1.5 rounded-xl border border-border transition-colors">
                          <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                          Disabled
                        </span>
                      )}
                    </button>
                  ) : null}

                  <button
                    onClick={() => handleOpenEdit(member)}
                    className="w-8 h-8 rounded-xl border border-border text-ink-secondary hover:text-ink-primary hover:bg-subtle flex items-center justify-center transition-all cursor-pointer shrink-0"
                    title="Edit staff details"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Commission Row for Mobile Card */}
              <div className="pt-2 border-t border-border flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Coins className="w-3.5 h-3.5 text-status-warning-text shrink-0" />
                  <span className="text-[11px] font-medium text-ink-secondary shrink-0">Commission:</span>
                  {stats.unsettledAmount > 0 ? (
                    <span className="font-extrabold text-status-success-text bg-status-success-bg px-2 py-0.5 rounded-lg border border-border text-xs truncate">
                      +{formatCurrency(stats.unsettledAmount)} Pending
                    </span>
                  ) : (
                    <span className="text-[11px] font-semibold text-ink-muted italic">
                      No commissions earned yet
                    </span>
                  )}
                </div>

                {stats.unsettledAmount > 0 && (
                  <button
                    type="button"
                    onClick={() => handleOpenSettle(member)}
                    className="h-7 px-2.5 rounded-xl bg-primary hover:bg-primary active:scale-95 text-primary-foreground font-bold text-[11px] flex items-center gap-1 shadow-2xs transition-all cursor-pointer shrink-0"
                  >
                    <Wallet className="w-3 h-3" />
                    <span>Settle</span>
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Desktop Table View (Hidden on mobile) */}
      <Card className="hidden md:block">
        <CardHeader className="py-3.5 px-6 border-b border-border">
          <CardTitle className="text-sm font-bold text-ink-primary">
            Active Staff Directory ({staff.length})
          </CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-subtle text-ink-secondary uppercase tracking-wider border-b border-border">
              <tr>
                <th className="px-6 py-3 font-medium">Employee</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium">Assigned Store</th>
                <th className="px-4 py-3 font-medium">Accumulated Commission</th>
                <th className="px-4 py-3 font-medium text-center">Approval Status</th>
                <th className="px-6 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-ink-secondary">
              {staff.map((member) => {
                const assignedStore = stores.find(s => s.id === member.storeId)
                const isPending = member.status === 'pending' || (member.role === 'salesperson' && member.active === false && member.status !== 'approved' && member.status !== 'rejected')
                const isRejected = member.status === 'rejected'
                const stats = getStaffCommissionStats ? getStaffCommissionStats(member) : { unsettledAmount: 0, unsettledSales: [], settledAmount: 0, settlements: [], totalEarned: 0 }

                return (
                  <tr key={member.id} className="hover:bg-subtle transition-colors">
                    <td className="px-6 py-3.5">
                      <div className="font-bold text-ink-primary">{member.name}</div>
                      <div className="text-[11px] text-ink-muted">{member.email}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      {member.role === 'owner' ? (
                        <Badge variant="purple">👑 Owner</Badge>
                      ) : member.role === 'admin' ? (
                        <Badge className="bg-subtle text-ink-primary border-border">⚡ Admin</Badge>
                      ) : (
                        <Badge variant="info">👤 Salesperson</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      {assignedStore ? assignedStore.name : 'All Locations / Central'}
                    </td>
                    <td className="px-4 py-3.5">
                      {stats.unsettledAmount > 0 ? (
                        <div className="flex items-center gap-2.5">
                          <div>
                            <div className="font-extrabold text-status-success-text text-xs">
                              +{formatCurrency(stats.unsettledAmount)}
                            </div>
                            <div className="text-[10px] text-ink-muted font-medium">
                              {stats.unsettledSales.length} {stats.unsettledSales.length === 1 ? 'sale' : 'sales'} pending
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleOpenSettle(member)}
                            className="px-2.5 py-1 bg-primary hover:bg-primary text-primary-foreground rounded-xl text-[11px] font-bold shadow-2xs transition-all cursor-pointer flex items-center gap-1 active:scale-95"
                          >
                            <Wallet className="w-3 h-3" />
                            <span>Settle</span>
                          </button>
                        </div>
                      ) : (
                        <div>
                          <div className="text-ink-muted italic text-[11px] font-medium">
                            No commissions earned yet
                          </div>
                          {stats.settledAmount > 0 && (
                            <div className="text-[10px] text-ink-muted">
                              Total Paid: {formatCurrency(stats.settledAmount)}
                            </div>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      {isPending ? (
                        <div className="inline-flex items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-status-warning-text bg-status-warning-bg px-2 py-0.5 rounded-full border border-border">
                            <Clock className="w-3 h-3 text-status-warning-text" /> Pending Approval
                          </span>
                          <button
                            onClick={() => handleApprove(member.id)}
                            disabled={processingId === member.id}
                            className="text-[10px] font-bold text-status-success-text hover:text-status-success-text bg-status-success-bg hover:bg-status-success-bg px-2 py-0.5 rounded-full border border-border transition-colors cursor-pointer"
                          >
                            Approve Now
                          </button>
                        </div>
                      ) : isRejected ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-status-danger-text bg-status-danger-bg px-2 py-0.5 rounded-full border border-border">
                          <XCircle className="w-3 h-3 text-status-danger-text" /> Rejected
                        </span>
                      ) : (
                        <button
                          onClick={() => member.role !== 'owner' && handleToggleStatus(member)}
                          disabled={member.role === 'owner'}
                          className="cursor-pointer"
                          title={member.role === 'owner' ? 'Owner account cannot be disabled' : 'Click to toggle active status'}
                        >
                          {member.active ? (
                            <span className="inline-flex items-center gap-1 text-[11px] text-status-success-text bg-status-success-bg px-2 py-0.5 rounded-full border border-border">
                              <CheckCircle2 className="w-3 h-3 text-status-success-text" /> Approved (Active)
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] text-ink-secondary bg-subtle px-2 py-0.5 rounded-full border border-border">
                              <XCircle className="w-3 h-3 text-ink-muted" /> Disabled
                            </span>
                          )}
                        </button>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleOpenEdit(member)}
                        className="text-xs p-1"
                      >
                        <Edit2 className="w-3.5 h-3.5 text-ink-secondary hover:text-ink-primary" />
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Add / Edit Staff Access Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingStaff ? `Manage Access: ${editingStaff.name}` : 'Staff Access & Assignment'}
      >
        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          {/* Staff Member Identity Banner (Read-only Login Email) */}
          <div className="flex items-center gap-3 p-3 bg-subtle border border-border rounded-2xl">
            <div className="w-10 h-10 rounded-xl bg-primary text-primary-foreground font-black text-xs flex items-center justify-center shrink-0 uppercase shadow-2xs">
              {formData.name ? formData.name.slice(0, 2).toUpperCase() : 'ST'}
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-bold text-ink-primary truncate">{formData.name}</h4>
              <div className="text-xs text-ink-muted truncate flex items-center gap-1.5 mt-0.5">
                <Lock className="w-3 h-3 text-ink-muted shrink-0" />
                <span className="font-mono tabular-nums">{formData.email}</span>
                <span className="text-[9px] font-bold uppercase tracking-wider text-ink-muted bg-subtle px-1.5 py-0.5 rounded ml-auto shrink-0">
                  Login Email
                </span>
              </div>
            </div>
          </div>

          <div>
            <label className="block font-bold text-ink-secondary mb-1">Full Name:</label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full p-2.5 bg-surface border border-border rounded-xl min-h-[44px] text-sm font-medium"
              placeholder="e.g. John Doe"
            />
          </div>

          <div className="pt-1 border-t border-border">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-ink-muted mb-2">
              Access & Permissions
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold text-ink-secondary mb-1">Role / Access Level:</label>
                <select
                  value={formData.role}
                  onChange={(e) => {
                    const newRole = e.target.value
                    const isOwnerOrAdmin = newRole === 'owner' || newRole === 'admin'
                    setFormData({
                      ...formData,
                      role: newRole,
                      canManageStock: isOwnerOrAdmin ? true : formData.canManageStock,
                      canManageStaff: isOwnerOrAdmin ? true : formData.canManageStaff,
                      allowCreditSales: isOwnerOrAdmin ? true : formData.allowCreditSales,
                    })
                  }}
                  className="w-full p-2.5 bg-surface border border-border rounded-xl min-h-[44px] text-xs font-semibold cursor-pointer"
                >
                  <option value="salesperson">Salesperson (Store Staff)</option>
                  <option value="admin">Administrator (Store & Stock Manager)</option>
                  <option value="owner">Business Owner (Full Access)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-ink-secondary mb-1">Approval Status:</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="w-full p-2.5 bg-surface border border-border rounded-xl min-h-[44px] text-xs font-semibold cursor-pointer"
                >
                  <option value="approved">Approved</option>
                  <option value="pending">Pending Approval</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
            </div>
          </div>

          {(formData.role === 'owner' || formData.role === 'admin') && (
            <div className="p-3 bg-subtle border border-border rounded-xl flex items-start gap-2.5">
              <Shield className="w-4 h-4 text-ink-primary shrink-0 mt-0.5" />
              <div className="text-[11px] text-ink-primary leading-relaxed">
                <strong>{formData.role === 'owner' ? 'Business Owner' : 'Administrator'} Privileges:</strong>
                <p className="mt-0.5 text-ink-primary">
                  Grants full authority across all store & warehouse locations, direct inventory additions & adjustments, staff administration, audit trail reports, and unrestricted POS sales.
                </p>
              </div>
            </div>
          )}

          {formData.role === 'salesperson' && (
            <div>
              <label className="block font-bold text-ink-secondary mb-1">Assigned Retail Store:</label>
              <select
                value={formData.storeId}
                onChange={(e) => setFormData({ ...formData, storeId: e.target.value })}
                className="w-full p-2.5 bg-surface border border-border rounded-xl min-h-[44px] text-xs font-semibold cursor-pointer"
              >
                {stores.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          )}

          {formData.status === 'approved' && formData.role === 'salesperson' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between p-3 bg-subtle border border-border rounded-xl">
                <div>
                  <div className="font-bold text-ink-primary text-xs">Active Staff Access</div>
                  <div className="text-[11px] text-ink-muted">Allow this member to access POS and make sales</div>
                </div>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, active: !formData.active })}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                    formData.active ? 'bg-primary' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-surface transition-transform shadow-xs ${
                      formData.active ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Unpaid / Credit Sales Access Permission */}
              <div className="flex items-center justify-between p-3 bg-status-warning-bg border border-border rounded-xl">
                <div>
                  <div className="font-bold text-status-warning-text text-xs flex items-center gap-1.5">
                    <ClockAlert className="w-3.5 h-3.5 text-status-warning-text" />
                    <span>Allow Unpaid / Credit Sales</span>
                  </div>
                  <div className="text-[11px] text-status-warning-text">Authorize salesperson to issue goods on credit</div>
                </div>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, allowCreditSales: !(formData.allowCreditSales ?? true) })}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                    formData.allowCreditSales !== false ? 'bg-status-warning-text' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-surface transition-transform shadow-xs ${
                      formData.allowCreditSales !== false ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Direct Stock Management Permission */}
              <div className="flex items-center justify-between p-3 bg-subtle border border-border rounded-xl">
                <div>
                  <div className="font-bold text-ink-primary text-xs flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-accent" />
                    <span>Direct Stock Management</span>
                  </div>
                  <div className="text-[11px] text-accent">Allow restock and product additions directly without Telegram owner approval</div>
                </div>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, canManageStock: !formData.canManageStock })}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                    formData.canManageStock ? 'bg-primary' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-surface transition-transform shadow-xs ${
                      formData.canManageStock ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Pending Unpaid Debt Summary */}
              {editingStaffUnpaidTotal > 0 && (
                <div className="flex items-center justify-between p-2.5 bg-status-warning-bg border border-border rounded-xl text-status-warning-text text-xs">
                  <div className="flex items-center gap-2">
                    <ClockAlert className="w-4 h-4 text-status-warning-text shrink-0" />
                    <div>
                      <span className="font-bold">Recorded Customer Debt: </span>
                      <span className="font-extrabold text-status-warning-text">{formatCurrency(editingStaffUnpaidTotal)}</span>
                      <span className="text-status-warning-text text-[11px] ml-1">
                        ({editingStaffUnpaidSales.length} open {editingStaffUnpaidSales.length === 1 ? 'debt' : 'debts'})
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="pt-2 flex flex-col-reverse sm:flex-row justify-end gap-2">
            <Button variant="ghost" size="md" onClick={() => setIsModalOpen(false)} className="w-full sm:w-auto">
              Cancel
            </Button>
            <Button variant="primary" size="md" type="submit" className="w-full sm:w-auto font-bold min-h-[44px]">
              Save Access Settings
            </Button>
          </div>
        </form>
      </Modal>

      {/* Settle Staff Commission Modal */}
      <Modal
        isOpen={settleModalOpen}
        onClose={() => !settlingInProgress && setSettleModalOpen(false)}
        title={selectedStaffForSettlement ? `Settle Commission: ${selectedStaffForSettlement.member.name}` : 'Settle Staff Commission'}
      >
        {selectedStaffForSettlement && (
          <form onSubmit={handleConfirmSettle} className="space-y-4 text-xs">
            {/* Multi-staff Selector if multiple have pending commissions */}
            {staffCommissionList.filter(item => item.stats.unsettledAmount > 0).length > 1 && (
              <div className="space-y-1.5 bg-subtle border border-border p-2.5 rounded-xl">
                <label className="block text-[11px] font-bold text-ink-secondary">
                  Select Staff Member to Settle:
                </label>
                <select
                  value={selectedStaffForSettlement.member.id || selectedStaffForSettlement.member._id}
                  onChange={(e) => {
                    const targetItem = staffCommissionList.find(
                      item => (item.member.id || item.member._id) === e.target.value
                    )
                    if (targetItem) {
                      setSelectedStaffForSettlement(targetItem)
                      setNotes(`Commission payout for ${targetItem.stats.unsettledSales.length} sales`)
                    }
                  }}
                  className="w-full bg-surface border border-border rounded-lg p-2 text-xs font-bold text-ink-primary focus:outline-none focus:ring-2 focus:ring-accent/30 cursor-pointer"
                >
                  {staffCommissionList
                    .filter(item => item.stats.unsettledAmount > 0)
                    .map(item => (
                      <option key={item.member.id || item.member._id} value={item.member.id || item.member._id}>
                        {item.member.name} ({item.member.role}) — {formatCurrency(item.stats.unsettledAmount)} pending ({item.stats.unsettledSales.length} sales)
                      </option>
                    ))}
                </select>
              </div>
            )}
            {/* Staff Identity & Balance Banner */}
            <div className="p-4 bg-status-success-bg border border-border rounded-2xl flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-primary text-primary-foreground font-black text-sm flex items-center justify-center shrink-0 shadow-2xs">
                  {selectedStaffForSettlement.member.name?.slice(0, 2).toUpperCase() || 'SP'}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-ink-primary leading-snug">
                    {selectedStaffForSettlement.member.name}
                  </h4>
                  <p className="text-xs text-ink-secondary font-mono tabular-nums">
                    {selectedStaffForSettlement.member.email}
                  </p>
                  <p className="text-[11px] text-status-success-text font-semibold mt-0.5">
                    Accumulated across {selectedStaffForSettlement.stats.unsettledSales.length} sales
                  </p>
                </div>
              </div>

              <div className="text-right">
                <span className="text-[10px] uppercase font-bold tracking-wider text-status-success-text block">
                  Amount to Clear
                </span>
                <span className="text-lg sm:text-xl font-black text-status-success-text">
                  {formatCurrency(selectedStaffForSettlement.stats.unsettledAmount)}
                </span>
              </div>
            </div>

            {/* Payment Method Selector */}
            <div className="space-y-1.5">
              <label className="block font-bold text-ink-secondary">
                Payout Method:
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'Cash', label: 'Cash', icon: '💵' },
                  { id: 'CBE', label: 'CBE Bank', icon: '🏦' },
                  { id: 'Telebirr', label: 'Telebirr', icon: '📱' },
                  { id: 'Bank Transfer', label: 'Other Bank', icon: '🏛️' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setPayoutMethod(m.id)
                      if (m.id === 'CBE') setBankProvider('Commercial Bank of Ethiopia (CBE)')
                      if (m.id === 'Telebirr') setBankProvider('Telebirr')
                    }}
                    className={`p-2.5 rounded-xl border text-left font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
                      payoutMethod === m.id
                        ? 'border-border bg-status-success-bg text-status-success-text ring-2 ring-accent/20'
                        : 'border-border bg-surface text-ink-secondary hover:bg-subtle'
                    }`}
                  >
                    <span className="text-sm">{m.icon}</span>
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Provider and Reference fields when banking/telebirr */}
            {payoutMethod !== 'Cash' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-ink-secondary mb-1">
                    Bank / Provider:
                  </label>
                  <input
                    type="text"
                    value={bankProvider}
                    onChange={(e) => setBankProvider(e.target.value)}
                    placeholder="e.g. CBE, Telebirr, Awash"
                    className="w-full p-2.5 bg-surface border border-border rounded-xl min-h-[42px] text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-ink-secondary mb-1">
                    Transfer Ref / Slip # (Optional):
                  </label>
                  <input
                    type="text"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="e.g. TX12345678"
                    className="w-full p-2.5 bg-surface border border-border rounded-xl min-h-[42px] text-xs font-semibold"
                  />
                </div>
              </div>
            )}

            {/* Notes / Memo */}
            <div>
              <label className="block font-bold text-ink-secondary mb-1">
                Settlement Memo / Notes (Optional):
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Weekly commission settlement paid"
                className="w-full p-2.5 bg-surface border border-border rounded-xl min-h-[42px] text-xs font-semibold"
              />
            </div>

            {/* Notice */}
            <div className="p-3 rounded-xl bg-subtle border border-border text-ink-secondary text-[11px] leading-relaxed">
              <strong>Notice:</strong> Confirming this settlement clears{' '}
              <strong>{selectedStaffForSettlement.member.name}</strong>&apos;s pending commission balance to <strong>0 ETB</strong> (displaying &ldquo;No commissions earned yet&rdquo;). An automated Telegram receipt notification will also be dispatched to all business owners.
            </div>

            {/* Actions */}
            <div className="pt-2 flex flex-col-reverse sm:flex-row justify-end gap-2">
              <Button
                variant="ghost"
                size="md"
                type="button"
                disabled={settlingInProgress}
                onClick={() => setSettleModalOpen(false)}
                className="w-full sm:w-auto"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="md"
                type="submit"
                disabled={settlingInProgress}
                className="w-full sm:w-auto font-bold min-h-[44px] bg-primary hover:bg-primary text-primary-foreground"
              >
                {settlingInProgress
                  ? 'Settling Payout...'
                  : `Clear & Pay ${formatCurrency(selectedStaffForSettlement.stats.unsettledAmount)}`}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Commission Settlement History Modal */}
      <Modal
        isOpen={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        title="Commission Payout History"
      >
        <div className="space-y-3 text-xs">
          {(!commissionSettlements || commissionSettlements.length === 0) ? (
            <div className="py-10 text-center space-y-2">
              <History className="w-8 h-8 text-ink-muted mx-auto" />
              <p className="text-xs font-bold text-ink-secondary">No Commission Payouts Recorded Yet</p>
              <p className="text-[11px] text-ink-muted max-w-xs mx-auto">
                When you settle staff commissions, a permanent log and receipt will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
              {commissionSettlements.map((cs) => (
                <div
                  key={cs.id || cs._id}
                  className="p-3 bg-surface border border-border rounded-2xl shadow-2xs space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-subtle text-ink-primary font-black text-xs flex items-center justify-center shrink-0 border border-border">
                        {cs.staffName?.slice(0, 2).toUpperCase() || 'SP'}
                      </div>
                      <div>
                        <h4 className="font-bold text-ink-primary leading-none">{cs.staffName}</h4>
                        <span className="text-[10px] text-ink-muted mt-0.5 block">
                          {cs.createdAt ? new Date(cs.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Recently'}
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="font-extrabold text-status-success-text text-sm">
                        {formatCurrency(cs.amount || 0)}
                      </div>
                      <Badge variant="purple" className="text-[9px] px-1.5 py-0">
                        {cs.paymentMethod || 'Cash'}
                      </Badge>
                    </div>
                  </div>

                  <div className="text-[11px] text-ink-secondary pt-1 border-t border-border flex flex-wrap items-center justify-between gap-1">
                    <span>
                      Settled by: <strong className="text-ink-secondary">{cs.settledByUserName || 'Owner'}</strong>
                    </span>
                    {cs.salesCount ? (
                      <span className="text-ink-muted">
                        ({cs.salesCount} sales cleared)
                      </span>
                    ) : null}
                    {cs.reference && (
                      <span className="font-mono tabular-nums text-[10px] bg-subtle px-1.5 py-0.5 rounded text-ink-secondary">
                        Ref: {cs.reference}
                      </span>
                    )}
                  </div>
                  {cs.notes && (
                    <p className="text-[10px] text-ink-secondary italic mt-0.5">
                      Memo: {cs.notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 flex justify-end">
            <Button
              variant="outline"
              size="md"
              onClick={() => setHistoryModalOpen(false)}
              className="w-full sm:w-auto"
            >
              Close
            </Button>
          </div>
        </div>
      </Modal>

    </div>
  )
}
