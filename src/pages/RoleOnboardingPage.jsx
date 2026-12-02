import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUser, useClerk } from '@clerk/clerk-react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { Building2, UserCheck, ShieldCheck, ArrowRight, Sparkles, AlertCircle, Loader2, LogOut, CheckCircle2 } from 'lucide-react'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'

export function RoleOnboardingPage() {
  const { user } = useUser()
  const { signOut } = useClerk()
  const navigate = useNavigate()

  const createOwner = useMutation(api.users.createOwner)
  const registerSalesperson = useMutation(api.users.registerSalesperson)

  const [selectedRole, setSelectedRole] = useState(null) // 'owner' | 'salesperson'
  const [businessName, setBusinessName] = useState('')
  const [companyCode, setCompanyCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleOwnerSubmit = async (e) => {
    e.preventDefault()
    if (!businessName.trim()) {
      setError('Please enter your business or company name.')
      return
    }

    setLoading(true)
    setError('')
    try {
      await createOwner({
        userId: user?.id,
        email: user?.primaryEmailAddress?.emailAddress || '',
        name: user?.fullName || user?.firstName || 'Owner',
        businessName: businessName.trim(),
      })
      navigate('/pos', { replace: true })
    } catch (err) {
      console.error('Failed to create owner account:', err)
      setError(err?.message || 'Failed to complete owner setup. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleSalespersonSubmit = async (e) => {
    e.preventDefault()
    const cleanCode = companyCode.trim().toUpperCase()
    if (cleanCode.length !== 6) {
      setError('Please enter a valid 6-character company code.')
      return
    }

    setLoading(true)
    setError('')
    try {
      await registerSalesperson({
        userId: user?.id,
        email: user?.primaryEmailAddress?.emailAddress || '',
        name: user?.fullName || user?.firstName || 'Salesperson',
        companyCode: cleanCode,
      })
      navigate('/awaiting-approval', { replace: true })
    } catch (err) {
      console.error('Failed to register salesperson:', err)
      setError(err?.message || 'Invalid company code or unable to link account.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-subtle via-surface to-subtle flex flex-col justify-center items-center px-4 py-8 text-ink-primary">
      {/* Brand Header - Side by Side */}
      <div className="flex items-center justify-center gap-3 mb-6 sm:mb-8">
        <div className="w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-black text-xl shadow-lg border border-primary">
          O
        </div>
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">OMESTOCK</h1>
      </div>

      <Card className="bg-surface rounded-3xl shadow-2xl border border-border w-full max-w-lg p-5 sm:p-8 animate-in fade-in duration-200">
        <div className="text-center mb-6">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-subtle text-ink-secondary font-bold text-xs uppercase tracking-wider mb-2 border border-border">
            <Sparkles className="w-3.5 h-3.5 text-accent" />
            Welcome, {user?.firstName || user?.fullName || 'User'}
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-ink-primary tracking-tight mt-1">
            Choose Your Role
          </h2>
          <p className="text-xs sm:text-sm text-ink-secondary mt-1">
            Configure your workspace and system permissions
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-status-danger-bg border border-border flex items-start gap-3 text-status-danger-text text-sm">
            <AlertCircle className="w-5 h-5 text-status-danger-text shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Role Selection Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mb-6">
          {/* Owner Card */}
          <button
            type="button"
            onClick={() => {
              setSelectedRole('owner')
              setError('')
            }}
            className={`p-4 sm:p-5 rounded-2xl border-2 text-left transition-all relative cursor-pointer active:scale-[0.99] ${
              selectedRole === 'owner'
                ? 'border-primary bg-subtle shadow-md ring-2 ring-accent/20'
                : 'border-border hover:border-border hover:bg-subtle'
            }`}
          >
            {selectedRole === 'owner' && (
              <div className="absolute top-3.5 right-3.5 text-ink-primary">
                <CheckCircle2 className="w-5 h-5 fill-black text-white" />
              </div>
            )}
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center mb-3 transition-colors ${
              selectedRole === 'owner' ? 'bg-primary text-primary-foreground' : 'bg-subtle text-ink-primary'
            }`}>
              <Building2 className="w-5 h-5" />
            </div>
            <h3 className="font-extrabold text-ink-primary text-sm sm:text-base mb-1">Business Owner</h3>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Create an enterprise, manage warehouses, assign staff, and track stock & sales.
            </p>
          </button>

          {/* Salesperson Card */}
          <button
            type="button"
            onClick={() => {
              setSelectedRole('salesperson')
              setError('')
            }}
            className={`p-4 sm:p-5 rounded-2xl border-2 text-left transition-all relative cursor-pointer active:scale-[0.99] ${
              selectedRole === 'salesperson'
                ? 'border-border bg-status-success-bg shadow-md ring-2 ring-accent/20'
                : 'border-border hover:border-border hover:bg-subtle'
            }`}
          >
            {selectedRole === 'salesperson' && (
              <div className="absolute top-3.5 right-3.5 text-status-success-text">
                <CheckCircle2 className="w-5 h-5 fill-emerald-600 text-white" />
              </div>
            )}
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center mb-3 transition-colors ${
              selectedRole === 'salesperson' ? 'bg-primary text-primary-foreground' : 'bg-status-success-bg text-status-success-text'
            }`}>
              <UserCheck className="w-5 h-5" />
            </div>
            <h3 className="font-extrabold text-ink-primary text-sm sm:text-base mb-1">Salesperson</h3>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Join an existing business using a 6-digit company invite code.
            </p>
          </button>
        </div>

        {/* Specific Form based on role */}
        {selectedRole === 'owner' && (
          <form onSubmit={handleOwnerSubmit} className="space-y-4 pt-3 border-t border-border animate-in fade-in duration-200">
            <div>
              <label className="block text-xs font-bold text-ink-secondary uppercase tracking-wider mb-2">
                Business / Enterprise Name
              </label>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. Mekelle Electronics Trading"
                className="w-full px-4 py-3 rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-accent/20 text-sm font-medium"
              />
              <p className="text-xs text-ink-muted mt-1.5">
                Default central warehouse, retail store, and unique 6-digit invite code will automatically be initialized.
              </p>
            </div>

            <Button
              type="submit"
              disabled={loading || !businessName.trim()}
              className="w-full py-3 bg-primary hover:opacity-90 text-primary-foreground font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-sm transition-all"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Setting up your enterprise...</span>
                </>
              ) : (
                <>
                  <span>Launch Business Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </form>
        )}

        {selectedRole === 'salesperson' && (
          <form onSubmit={handleSalespersonSubmit} className="space-y-4 pt-3 border-t border-border animate-in fade-in duration-200">
            <div>
              <label className="block text-xs font-bold text-ink-secondary uppercase tracking-wider mb-2">
                6-Digit Company Code
              </label>
              <input
                type="text"
                required
                maxLength={6}
                value={companyCode}
                onChange={(e) => setCompanyCode(e.target.value.toUpperCase())}
                placeholder="e.g. A7X9M2"
                className="w-full px-4 py-3 rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-accent/30 text-center tracking-widest font-mono font-bold text-xl uppercase"
              />
              <p className="text-xs text-ink-muted mt-1.5 text-center">
                Ask your business owner or manager for your store's 6-character code.
              </p>
            </div>

            <Button
              type="submit"
              disabled={loading || companyCode.trim().length !== 6}
              className="w-full py-3 bg-primary hover:bg-primary text-primary-foreground font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-sm transition-all"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Connecting to company...</span>
                </>
              ) : (
                <>
                  <span>Join Team & Request Approval</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </form>
        )}

        <div className="mt-8 pt-4 border-t border-border flex items-center justify-between text-xs text-ink-muted">
          <span className="truncate max-w-[200px] sm:max-w-[280px]">
            Signed in as <strong className="text-ink-secondary font-semibold">{user?.primaryEmailAddress?.emailAddress}</strong>
          </span>
          <button
            type="button"
            onClick={() => signOut()}
            className="flex items-center gap-1.5 text-ink-secondary hover:text-ink-primary font-bold transition-colors cursor-pointer shrink-0 ml-2"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </Card>
    </div>
  )
}
export default RoleOnboardingPage
