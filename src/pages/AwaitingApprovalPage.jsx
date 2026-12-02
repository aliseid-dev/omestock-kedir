import React, { useState } from 'react'
import {
  Clock,
  ShieldAlert,
  Building2,
  User,
  Mail,
  KeyRound,
  RefreshCw,
  LogOut,
  Sparkles,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTenant } from '../context/TenantContext'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'

export function AwaitingApprovalPage({ orgInfo }) {
  const { currentUser, convexUser, clerkUser, signOutUser } = useAuth()
  const { companyCode: tenantCompanyCode } = useTenant()
  const [checking, setChecking] = useState(false)
  const [checkMessage, setCheckMessage] = useState('')

  const handleManualCheck = () => {
    setChecking(true)
    setCheckMessage('')
    setTimeout(() => {
      setChecking(false)
      if (convexUser?.status === 'approved') {
        setCheckMessage('Approved! Redirecting to workspace...')
      } else {
        setCheckMessage('Status checked. Still awaiting approval from owner.')
      }
      setTimeout(() => setCheckMessage(''), 4000)
    }, 600)
  }

  const organizationName =
    orgInfo?.name || convexUser?.client?.name || 'Your Organization'
  const companyCode =
    orgInfo?.companyCode || convexUser?.client?.companyCode || tenantCompanyCode || '------'
  const displayName =
    convexUser?.name || clerkUser?.fullName || clerkUser?.firstName || 'Salesperson'
  const userEmail =
    convexUser?.email || clerkUser?.primaryEmailAddress?.emailAddress || ''

  return (
    <div className="min-h-screen bg-gradient-to-br from-subtle via-surface to-subtle flex flex-col justify-center items-center px-4 py-8 selection:bg-primary selection:text-primary-foreground">
      {/* Brand Header */}
      <div className="flex items-center justify-center gap-3 mb-6 sm:mb-8">
        <div className="w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-black text-xl shadow-lg border border-primary">
          O
        </div>
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">OMESTOCK</h1>
      </div>

      {/* Main Card */}
      <div className="bg-surface rounded-3xl shadow-2xl border border-border w-full max-w-lg p-6 sm:p-8 animate-in fade-in zoom-in-95 duration-200">


        {/* Lockout Notice Banner */}
        <div className="mt-5 p-4 rounded-2xl bg-status-warning-bg border border-border flex items-start gap-3 text-left">
          <ShieldAlert className="w-5 h-5 text-status-warning-text shrink-0 mt-0.5" />
          <div className="text-xs text-status-warning-text space-y-1">
            <p className="font-bold">Register Access Restricted</p>
            <p className="text-status-warning-text/90 leading-normal">
              For enterprise security, new salesperson profiles must be authorized by an Owner or Administrator in the Staff Management control panel before operating POS registers or viewing inventory data.
            </p>
          </div>
        </div>

        {/* Account Details Summary */}
        <div className="mt-5 bg-subtle rounded-2xl p-4 border border-border space-y-2.5 text-xs text-left">
          <div className="text-[11px] font-bold text-ink-muted uppercase tracking-wider">
            Registration Details
          </div>

          <div className="flex items-center justify-between py-1 border-b border-border">
            <span className="text-ink-secondary flex items-center gap-1.5 font-medium">
              <User className="w-3.5 h-3.5 text-ink-muted" />
              Full Name
            </span>
            <span className="font-bold text-ink-primary">{displayName}</span>
          </div>

          <div className="flex items-center justify-between py-1 border-b border-border">
            <span className="text-ink-secondary flex items-center gap-1.5 font-medium">
              <Mail className="w-3.5 h-3.5 text-ink-muted" />
              Email
            </span>
            <span className="font-bold text-ink-primary truncate max-w-[220px]">{userEmail}</span>
          </div>

          <div className="flex items-center justify-between py-1 border-b border-border">
            <span className="text-ink-secondary flex items-center gap-1.5 font-medium">
              <Building2 className="w-3.5 h-3.5 text-ink-muted" />
              Organization
            </span>
            <span className="font-bold text-ink-primary">{organizationName}</span>
          </div>

          <div className="flex items-center justify-between py-1">
            <span className="text-ink-secondary flex items-center gap-1.5 font-medium">
              <KeyRound className="w-3.5 h-3.5 text-ink-muted" />
              Company Code
            </span>
            <span className="font-mono font-bold text-status-success-text bg-status-success-bg px-2 py-0.5 rounded border border-border text-xs">
              {companyCode}
            </span>
          </div>
        </div>

        {/* Manual Refresh Feedback */}
        {checkMessage && (
          <div className="mt-3 p-2.5 rounded-xl bg-subtle text-ink-secondary text-xs text-center font-medium animate-in fade-in">
            {checkMessage}
          </div>
        )}

        {/* Live Auto-Refresh Notice */}
        <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-ink-muted text-center font-medium">
          <Sparkles className="w-3.5 h-3.5 text-status-success-text" />
          <span>Activates immediately once approved.</span>
        </div>

        {/* Action Buttons */}
        <div className="mt-5 space-y-2">
          <Button
            type="button"
            variant="primary"
            size="lg"
            disabled={checking}
            onClick={handleManualCheck}
            className="w-full font-bold shadow-md min-h-[46px] text-xs flex items-center justify-center gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            <span>{checking ? 'Checking Status...' : 'Check Approval Status'}</span>
          </Button>

          <button
            type="button"
            onClick={signOutUser}
            className="w-full py-2.5 px-3 rounded-2xl border border-border text-ink-secondary hover:text-ink-primary hover:bg-subtle font-bold text-xs flex items-center justify-center gap-1.5 transition-colors touch-manipulation min-h-[44px]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  )
}
export default AwaitingApprovalPage
