import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Copy,
  Check,
  Loader2,
  RefreshCw,
  AlertTriangle,
  X,
  Sun,
  Moon,
  Sliders,
  Bell,
  Store,
  Database
} from 'lucide-react'
import { useTenant } from '../context/TenantContext'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useTheme } from '../context/ThemeContext'
import { Button } from '../components/ui/Button'

function ToggleSwitch({ checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-accent/30 ${
        checked ? 'bg-accent border-accent' : 'bg-subtle border-border'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 mt-[1px] ml-[1px] transform rounded-full bg-surface dark:bg-primary shadow-sm transition duration-200 ease-in-out ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  )
}

function SettingRow({ title, description, children }) {
  return (
    <div className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="space-y-0.5">
        <p className="text-xs sm:text-sm font-bold text-ink-primary">{title}</p>
        {description && (
          <p className="text-xs text-ink-secondary">{description}</p>
        )}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

export function SettingsPage() {
  const { toast } = useToast()
  const { isOwner, currentUser } = useAuth()
  const { theme, setTheme } = useTheme()
  const [activeTab, setActiveTab] = useState('general') // 'general' | 'notifications' | 'operations' | 'data'
  const {
    tenantName,
    activeOrg,
    companyCode,
    enterpriseSettings,
    commissionsEnabled,
    updateEnterpriseSettings,
    updateBusinessName,
    clearDatabaseData,
    wipeAndResetAccount,
    telegramSubscribers,
    ensureTelegramWebhook,
    getTelegramBotInfo,
  } = useTenant()

  const [bizName, setBizName] = useState(tenantName || '')
  const [savingBizName, setSavingBizName] = useState(false)
  const [copiedCode, setCopiedCode] = useState(false)

  const [lowStockThreshold, setLowStockThreshold] = useState(
    String(enterpriseSettings?.defaultLowStockThreshold ?? 5)
  )
  const [receiptNote, setReceiptNote] = useState(
    enterpriseSettings?.receiptFooterNote || ''
  )

  const [clearingData, setClearingData] = useState(false)
  const [wipingAccount, setWipingAccount] = useState(false)
  const [confirmAction, setConfirmAction] = useState(null) // null | 'clear' | 'wipe'
  const [confirmInput, setConfirmInput] = useState('')
  const [syncingTelegram, setSyncingTelegram] = useState(false)
  const [botInfo, setBotInfo] = useState(null)

  useEffect(() => {
    if (tenantName) setBizName(tenantName)
  }, [tenantName])

  useEffect(() => {
    setLowStockThreshold(String(enterpriseSettings?.defaultLowStockThreshold ?? 5))
    setReceiptNote(enterpriseSettings?.receiptFooterNote || '')
  }, [enterpriseSettings])

  // Ensure staff never remain on an owner-only tab
  useEffect(() => {
    if (!isOwner && (activeTab === 'operations' || activeTab === 'data')) {
      setActiveTab('general')
    }
  }, [isOwner, activeTab])

  const handleSaveBizName = async (e) => {
    e.preventDefault()
    const trimmed = bizName.trim()
    if (!trimmed) return
    setSavingBizName(true)
    try {
      await updateBusinessName(trimmed)
      toast.success('Saved', 'Business name updated.')
    } catch (err) {
      toast.error('Update Failed', err?.message || 'Could not update business name.')
    } finally {
      setSavingBizName(false)
    }
  }

  const handleCopyCode = () => {
    const code = companyCode || activeOrg?.companyCode
    if (!code) return
    navigator.clipboard.writeText(code)
    setCopiedCode(true)
    toast.info('Copied', 'Invite code copied.')
    setTimeout(() => setCopiedCode(false), 2000)
  }

  const handleSavePreferences = (e) => {
    e.preventDefault()
    const parsedThreshold = Math.max(0, parseInt(lowStockThreshold, 10) || 5)
    updateEnterpriseSettings({
      defaultLowStockThreshold: parsedThreshold,
      receiptFooterNote: receiptNote.trim(),
    })
    toast.success('Saved', 'Preferences updated.')
  }

  const handleSyncTelegram = async () => {
    setSyncingTelegram(true)
    try {
      await ensureTelegramWebhook?.()
      const info = await getTelegramBotInfo?.()
      setBotInfo(info)
      toast.success('Synced', 'Telegram bot verified.')
    } catch (err) {
      toast.error('Sync Failed', err?.message || 'Could not verify Telegram bot.')
    } finally {
      setSyncingTelegram(false)
    }
  }

  const openConfirmModal = (action) => {
    setConfirmAction(action)
    setConfirmInput('')
  }

  const closeConfirmModal = () => {
    if (clearingData || wipingAccount) return
    setConfirmAction(null)
    setConfirmInput('')
  }

  const requiredKeyword = confirmAction === 'wipe' ? 'wipe' : 'clear'
  const isConfirmMatch = confirmInput.trim().toLowerCase() === requiredKeyword

  const handleExecuteConfirmAction = async (e) => {
    e.preventDefault()
    if (!isConfirmMatch) return

    if (confirmAction === 'clear') {
      setClearingData(true)
      try {
        await clearDatabaseData()
        toast.success('Cleared', 'Inventory and sales cleared.')
        setConfirmAction(null)
        setConfirmInput('')
      } catch (err) {
        toast.error('Clear Failed', err?.message || 'Failed to clear data.')
      } finally {
        setClearingData(false)
      }
    } else if (confirmAction === 'wipe') {
      setWipingAccount(true)
      try {
        await wipeAndResetAccount()
        window.location.reload()
      } catch (err) {
        toast.error('Reset Failed', err?.message || 'Failed to wipe workspace.')
      } finally {
        setWipingAccount(false)
      }
    }
  }

  const hasBizNameChanges = Boolean(bizName.trim() && bizName.trim() !== tenantName)

  const tabs = [
    { id: 'general', label: 'General', icon: Sliders, ownerOnly: false },
    { id: 'notifications', label: 'Notifications', icon: Bell, ownerOnly: false },
    { id: 'operations', label: 'Operations & POS', icon: Store, ownerOnly: true },
    { id: 'data', label: 'Workspace Data', icon: Database, ownerOnly: true },
  ].filter((t) => !t.ownerOnly || isOwner)

  return (
    <div className="space-y-5 pb-24 sm:pb-12 animate-in fade-in duration-200">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-ink-primary tracking-tight">
            Settings
          </h1>
          <p className="text-xs text-ink-secondary mt-0.5">
            {isOwner
              ? 'Manage your workspace, operations, alerts, and preferences.'
              : 'Personalize your workspace appearance and alerts.'}
          </p>
        </div>
        <span className="inline-flex items-center self-start sm:self-auto px-3 py-1 rounded-full text-[11px] font-bold bg-subtle border border-border text-ink-secondary">
          {isOwner ? 'Owner Access' : 'Staff Access'}
        </span>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-subtle border border-border rounded-2xl w-fit">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                isActive
                  ? 'bg-surface text-ink-primary border border-border shadow-2xs'
                  : 'text-ink-secondary hover:text-ink-primary'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>

      {/* ─── TAB 1: GENERAL (Owner & Staff) ─── */}
      {activeTab === 'general' && (
        <div className="bg-surface rounded-2xl sm:rounded-3xl border border-border px-5 sm:px-8 divide-y divide-border">
          {/* Appearance (Light / Dark) */}
          <SettingRow
            title="Appearance"
            description="Switch between Light and Dark mode for your device."
          >
            <div className="inline-flex items-center p-1 rounded-xl bg-subtle border border-border gap-1">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  theme === 'light'
                    ? 'bg-surface text-ink-primary border border-border'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-surface text-ink-primary border border-border'
                    : 'text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Dark</span>
              </button>
            </div>
          </SettingRow>

          {/* Business Name (Editable for Owner, Read-only for Staff) */}
          {isOwner ? (
            <form
              onSubmit={handleSaveBizName}
              className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-0.5">
                <span className="text-xs sm:text-sm font-bold text-ink-primary block">
                  Business Name
                </span>
                <p className="text-xs text-ink-secondary">
                  Shown in the header, receipts, and exported reports.
                </p>
              </div>
              <div className="flex items-center gap-2 w-full sm:max-w-md">
                <input
                  type="text"
                  required
                  value={bizName}
                  onChange={(e) => setBizName(e.target.value)}
                  className="flex-1 text-sm px-3.5 py-2 bg-subtle text-ink-primary border border-border rounded-xl focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/25 focus:border-accent font-medium min-h-[42px]"
                  placeholder="Business name"
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={savingBizName || !hasBizNameChanges}
                  className="font-bold min-h-[42px] px-4 shrink-0"
                >
                  {savingBizName ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save'}
                </Button>
              </div>
            </form>
          ) : (
            <SettingRow
              title="Business & Store"
              description="Your active organization and assigned selling location."
            >
              <div className="text-right">
                <p className="text-xs sm:text-sm font-bold text-ink-primary">{tenantName}</p>
                {currentUser?.storeName && (
                  <p className="text-[11px] text-ink-muted">{currentUser.storeName}</p>
                )}
              </div>
            </SettingRow>
          )}

          {/* Staff Invite Code (Owner Only) */}
          {isOwner && (
            <SettingRow
              title="Staff Invite Code"
              description="Share this 6-digit code with new staff to join your organization."
            >
              <div className="flex items-center gap-3">
                <span className="text-base font-mono font-black tracking-widest text-ink-primary tabular-nums">
                  {companyCode || activeOrg?.companyCode || '------'}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface border border-border hover:bg-subtle text-ink-primary text-xs font-bold transition-colors cursor-pointer"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-status-success-text" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </SettingRow>
          )}

          {/* Account Profile Shortcut */}
          <SettingRow
            title="Account & Passcode"
            description="View your role, assigned store, and POS security details."
          >
            <Link
              to="/profile"
              className="inline-flex items-center px-3.5 py-2 rounded-xl bg-surface border border-border hover:bg-subtle text-ink-primary text-xs font-bold transition-colors"
            >
              Open Profile
            </Link>
          </SettingRow>
        </div>
      )}

      {/* ─── TAB 2: NOTIFICATIONS (Staff sees Low Stock; Owner sees all + Telegram) ─── */}
      {activeTab === 'notifications' && (
        <div className="bg-surface rounded-2xl sm:rounded-3xl border border-border px-5 sm:px-8 divide-y divide-border">
          <SettingRow
            title="Notify on Low Stock"
            description="Receive a notification when an item drops below the low-stock threshold."
          >
            <ToggleSwitch
              checked={enterpriseSettings?.notifyOnLowStock !== false}
              onChange={(val) => {
                updateEnterpriseSettings({ notifyOnLowStock: val })
                toast.info(val ? 'Low-Stock Alerts On' : 'Low-Stock Alerts Off')
              }}
            />
          </SettingRow>

          {isOwner && (
            <>
              <SettingRow
                title="Notify on Item Edited"
                description="Receive a notification when a product's price, details, or stock is edited."
              >
                <ToggleSwitch
                  checked={enterpriseSettings?.notifyOnItemEdited !== false}
                  onChange={(val) => {
                    updateEnterpriseSettings({ notifyOnItemEdited: val })
                    toast.info(val ? 'Item Edit Alerts On' : 'Item Edit Alerts Off')
                  }}
                />
              </SettingRow>

              <SettingRow
                title="Notify on Approval Requests"
                description="Receive a notification when staff submit a transfer or purchase request."
              >
                <ToggleSwitch
                  checked={enterpriseSettings?.notifyOnApprovalRequest !== false}
                  onChange={(val) => {
                    updateEnterpriseSettings({ notifyOnApprovalRequest: val })
                    toast.info(val ? 'Approval Alerts On' : 'Approval Alerts Off')
                  }}
                />
              </SettingRow>

              <SettingRow
                title="Notify on Completed Sales"
                description="Receive a notification each time a POS sale is completed."
              >
                <ToggleSwitch
                  checked={Boolean(enterpriseSettings?.notifyOnSaleRecorded)}
                  onChange={(val) => {
                    updateEnterpriseSettings({ notifyOnSaleRecorded: val })
                    toast.info(val ? 'Sale Alerts On' : 'Sale Alerts Off')
                  }}
                />
              </SettingRow>

              <SettingRow
                title="Telegram Bot"
                description={
                  botInfo?.username
                    ? `Connected as @${botInfo.username} • ${telegramSubscribers?.length || 0} subscribers`
                    : `${telegramSubscribers?.length || 0} subscriber${telegramSubscribers?.length === 1 ? '' : 's'} connected for live alerts.`
                }
              >
                <button
                  type="button"
                  disabled={syncingTelegram}
                  onClick={handleSyncTelegram}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface border border-border hover:bg-subtle text-ink-primary text-xs font-bold transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingTelegram ? 'animate-spin' : ''}`} />
                  <span>{syncingTelegram ? 'Syncing...' : 'Verify Bot'}</span>
                </button>
              </SettingRow>
            </>
          )}
        </div>
      )}

      {/* ─── TAB 3: OPERATIONS & POS (Owner Only) ─── */}
      {isOwner && activeTab === 'operations' && (
        <div className="bg-surface rounded-2xl sm:rounded-3xl border border-border px-5 sm:px-8 divide-y divide-border">
          <SettingRow
            title="Staff Commissions"
            description="Turn off to hide all commission rates, POS counters, and payout tracking."
          >
            <ToggleSwitch
              checked={commissionsEnabled}
              onChange={(val) => {
                updateEnterpriseSettings({ commissionsEnabled: val })
                toast.success(val ? 'Commissions Enabled' : 'Commissions Disabled')
              }}
            />
          </SettingRow>

          <SettingRow
            title="Require Approval for Transfers"
            description="Staff transfers between warehouse and stores wait for owner approval."
          >
            <ToggleSwitch
              checked={Boolean(enterpriseSettings?.requireApprovalForTransfers)}
              onChange={(val) => {
                updateEnterpriseSettings({ requireApprovalForTransfers: val })
                toast.info(val ? 'Transfer Approval On' : 'Transfer Approval Off')
              }}
            />
          </SettingRow>

          <SettingRow
            title="Require Approval for Direct Purchases"
            description="Staff direct stock-in purchases require owner review before updating stock."
          >
            <ToggleSwitch
              checked={Boolean(enterpriseSettings?.requireApprovalForPurchases)}
              onChange={(val) => {
                updateEnterpriseSettings({ requireApprovalForPurchases: val })
                toast.info(val ? 'Purchase Approval On' : 'Purchase Approval Off')
              }}
            />
          </SettingRow>

          <form onSubmit={handleSavePreferences} className="py-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <span className="text-xs sm:text-sm font-bold text-ink-primary block">
                  Low-Stock Alert Threshold
                </span>
                <p className="text-xs text-ink-secondary">
                  Default minimum stock count before an item is flagged as low.
                </p>
              </div>
              <input
                type="number"
                min="0"
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                className="w-full sm:w-32 text-sm px-3.5 py-2 bg-subtle text-ink-primary border border-border rounded-xl focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/25 focus:border-accent font-medium min-h-[42px] tabular-nums"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <span className="text-xs sm:text-sm font-bold text-ink-primary block">
                  Receipt Footer Note
                </span>
                <p className="text-xs text-ink-secondary">
                  Custom message printed at the bottom of POS receipts.
                </p>
              </div>
              <div className="flex items-center gap-2 w-full sm:max-w-md">
                <input
                  type="text"
                  value={receiptNote}
                  onChange={(e) => setReceiptNote(e.target.value)}
                  placeholder="Thank you for your business!"
                  className="flex-1 text-sm px-3.5 py-2 bg-subtle text-ink-primary border border-border rounded-xl focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/25 focus:border-accent font-medium min-h-[42px]"
                />
                <Button type="submit" variant="primary" size="sm" className="font-bold min-h-[42px] px-4 shrink-0">
                  Save
                </Button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ─── TAB 4: WORKSPACE DATA (Owner Only) ─── */}
      {isOwner && activeTab === 'data' && (
        <div className="bg-surface rounded-2xl sm:rounded-3xl border border-border px-5 sm:px-8 divide-y divide-border">
          <SettingRow
            title="Workspace Data"
            description="Clear inventory & sales to start fresh, or wipe the entire workspace."
          >
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={clearingData}
                onClick={() => openConfirmModal('clear')}
                className="px-3.5 py-2 rounded-xl bg-status-warning-bg text-status-warning-text font-bold text-xs transition-opacity hover:opacity-90 cursor-pointer min-h-[40px]"
              >
                {clearingData ? 'Clearing...' : 'Clear Data'}
              </button>
              <button
                type="button"
                disabled={wipingAccount}
                onClick={() => openConfirmModal('wipe')}
                className="px-3.5 py-2 rounded-xl bg-status-danger-bg text-status-danger-text font-bold text-xs transition-opacity hover:opacity-90 cursor-pointer min-h-[40px]"
              >
                {wipingAccount ? 'Wiping...' : 'Wipe Workspace'}
              </button>
            </div>
          </SettingRow>
        </div>
      )}

      {/* Typed Confirmation Modal for Clear Data / Wipe Workspace */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--backdrop)] backdrop-blur-sm animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeConfirmModal()
          }}
        >
          <div
            className="w-full max-w-md bg-surface border border-border rounded-3xl p-6 space-y-4 animate-in zoom-in-95 duration-150"
            role="dialog"
            aria-modal="true"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                    confirmAction === 'wipe'
                      ? 'bg-status-danger-bg text-status-danger-text'
                      : 'bg-status-warning-bg text-status-warning-text'
                  }`}
                >
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-ink-primary">
                    {confirmAction === 'wipe' ? 'Wipe Workspace' : 'Clear All Data'}
                  </h3>
                  <p className="text-xs text-ink-secondary">
                    {confirmAction === 'wipe'
                      ? 'Deletes stores, products, sales, and resets to setup.'
                      : 'Deletes all products, stock counts, and sales records.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeConfirmModal}
                className="p-1.5 rounded-lg text-ink-muted hover:text-ink-primary hover:bg-subtle cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleExecuteConfirmAction} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink-secondary mb-1.5">
                  Type <span className="font-mono font-black text-ink-primary">{requiredKeyword}</span> to confirm:
                </label>
                <input
                  type="text"
                  autoFocus
                  required
                  value={confirmInput}
                  onChange={(e) => setConfirmInput(e.target.value)}
                  placeholder={`Type "${requiredKeyword}"`}
                  className="w-full text-sm px-3.5 py-2.5 bg-subtle text-ink-primary border border-border rounded-xl focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/25 font-mono min-h-[44px]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={closeConfirmModal}
                  disabled={clearingData || wipingAccount}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-surface border border-border text-ink-primary hover:bg-subtle transition-colors cursor-pointer min-h-[40px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!isConfirmMatch || clearingData || wipingAccount}
                  className={`px-4 py-2 rounded-xl text-xs font-bold text-white transition-opacity cursor-pointer min-h-[40px] disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 ${
                    confirmAction === 'wipe'
                      ? 'bg-status-danger-text'
                      : 'bg-status-warning-text'
                  }`}
                >
                  {(clearingData || wipingAccount) && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  <span>
                    {confirmAction === 'wipe'
                      ? wipingAccount
                        ? 'Wiping...'
                        : 'Confirm Wipe'
                      : clearingData
                      ? 'Clearing...'
                      : 'Confirm Clear'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
