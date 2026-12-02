import React, { useState, useEffect } from 'react'
import {
  LogOut,
  Store,
  Trash2,
  ShieldCheck,
  Loader2,
  KeyRound,
  ArrowRight
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTenant } from '../context/TenantContext'
import { useToast } from '../context/ToastContext'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'

export function ProfilePage() {
  const { toast } = useToast()
  const {
    clerkUser,
    currentUser: authUser,
    updateUserProfile,
    signOutUser,
    getAvatar
  } = useAuth()

  const {
    currentUser: tenantUser,
    stores,
    deleteAccount,
  } = useTenant()

  const user = tenantUser || authUser
  const email = clerkUser?.primaryEmailAddress?.emailAddress || user?.email || ''

  // Display Name
  const [displayName, setDisplayName] = useState(user?.name || '')
  const [savingName, setSavingName] = useState(false)
  const [sendingReset, setSendingReset] = useState(false)
  const [deletingUser, setDeletingUser] = useState(false)

  useEffect(() => {
    if (user?.name) {
      setDisplayName(user.name)
    }
  }, [user?.name])

  const handleUpdateName = async (e) => {
    e.preventDefault()
    const trimmed = displayName.trim()
    if (!trimmed) {
      toast.warning('Name Required', 'Display name cannot be blank.')
      return
    }

    setSavingName(true)
    try {
      await updateUserProfile(trimmed)
      toast.success('Saved', 'Display name updated.')
    } catch (err) {
      toast.error('Update Failed', err?.message || 'Failed to update display name.')
    } finally {
      setSavingName(false)
    }
  }

  const handleSendResetCode = async () => {
    if (!email) return
    setSendingReset(true)
    try {
      sessionStorage.setItem('omestock_reset_pw_email', email)
    } catch {}
    toast.info('Redirecting', `Sending a reset code to ${email}...`)
    await signOutUser()
  }

  const handleDeleteAccount = async () => {
    const confirmed = window.confirm(
      'Permanently delete your personal account? This removes your profile and login and cannot be undone.'
    )
    if (!confirmed) return

    setDeletingUser(true)
    try {
      if (clerkUser?.id) {
        await deleteAccount(clerkUser.id)
      }
      if (clerkUser?.delete) {
        await clerkUser.delete()
      } else {
        await signOutUser()
      }
    } catch (err) {
      console.error(err)
      toast.error('Deletion Failed', err?.message || 'Failed to delete account.')
    } finally {
      setDeletingUser(false)
    }
  }

  const assignedStore = stores?.find(s => s.id === user?.storeId)
  const roleLabel =
    user?.role === 'owner'
      ? 'Owner'
      : user?.role === 'admin'
      ? 'Admin'
      : 'Salesperson'

  const hasNameChanges = Boolean(displayName.trim() && displayName.trim() !== (user?.name || ''))

  return (
    <div className="space-y-5 pb-24 sm:pb-12 animate-in fade-in duration-200">
      {/* Page Title */}
      <div className="px-1">
        <h1 className="text-xl sm:text-2xl font-black text-ink-primary tracking-tight">
          My Profile
        </h1>
      </div>

      <div className="bg-surface rounded-2xl sm:rounded-3xl border border-border overflow-hidden divide-y divide-border">
        {/* Identity Header */}
        <div className="p-5 sm:p-6 flex items-center gap-4">
          {clerkUser?.imageUrl ? (
            <img
              src={clerkUser.imageUrl}
              alt={user?.name || 'User'}
              className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border border-border shrink-0"
            />
          ) : (
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-primary text-primary-foreground font-black text-lg sm:text-xl flex items-center justify-center shrink-0">
              {getAvatar(displayName || user?.name, email)}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-black text-ink-primary truncate">
                {user?.name || displayName || 'User'}
              </h2>
              <Badge
                variant={user?.role === 'owner' ? 'info' : user?.role === 'admin' ? 'info' : 'default'}
                className="text-[11px] px-2 py-0.5 font-bold"
              >
                {roleLabel}
              </Badge>
            </div>
            <p className="text-xs text-ink-secondary truncate mt-0.5">{email}</p>
            {(assignedStore || user?.role === 'owner') && (
              <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-secondary mt-1.5">
                {assignedStore ? (
                  <>
                    <Store className="w-3 h-3 text-status-success-text" />
                    <span>{assignedStore.name}</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-3 h-3 text-status-success-text" />
                    <span>All Locations</span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Display Name */}
        <form onSubmit={handleUpdateName} className="p-5 sm:p-6 space-y-2">
          <label className="block text-xs font-bold text-ink-primary">
            Display Name
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="flex-1 text-sm px-3.5 py-2.5 bg-subtle text-ink-primary border border-border rounded-xl focus:bg-surface focus:outline-none focus:ring-2 focus:ring-accent/25 focus:border-accent font-medium min-h-[44px]"
              placeholder="Your name"
            />
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={savingName || !hasNameChanges}
              className="font-bold min-h-[44px] sm:px-5 shrink-0"
            >
              {savingName ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save'}
            </Button>
          </div>
        </form>

        {/* Password Reset Redirect */}
        <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-4 h-4 text-ink-secondary shrink-0" />
            <div>
              <p className="text-xs font-bold text-ink-primary">Password</p>
              <p className="text-[11px] text-ink-secondary">
                Receive a 6-digit verification code via email to reset your password.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={sendingReset || !email}
            onClick={handleSendResetCode}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-ink-primary bg-surface border border-border hover:bg-subtle disabled:opacity-50 transition-colors cursor-pointer min-h-[40px] shrink-0"
          >
            {sendingReset ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <>
                <span>Reset Password</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>

        {/* Session & Account Actions */}
        <div className="p-5 sm:p-6 bg-subtle/60 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <button
            type="button"
            disabled={deletingUser}
            onClick={handleDeleteAccount}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-status-danger-text hover:bg-status-danger-bg transition-colors cursor-pointer min-h-[44px]"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{deletingUser ? 'Deleting...' : 'Delete Account'}</span>
          </button>

          <Button
            type="button"
            variant="danger"
            size="md"
            onClick={signOutUser}
            className="font-bold text-xs min-h-[44px] sm:px-5"
          >
            <LogOut className="w-4 h-4 mr-1.5" />
            <span>Sign Out</span>
          </Button>
        </div>
      </div>
    </div>
  )
}
