import React, { useState, useEffect } from 'react'
import { Lock, Delete, Mail, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { Button } from '../ui/Button'

export function PasscodeModal() {
  const {
    isPasscodeLocked,
    pendingUser,
    currentUser,
    verifyPasscode,
    requestPasscodeReset,
    switchUser
  } = useAuth()

  const [pin, setPin] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [showForgot, setShowForgot] = useState(false)
  const [resetEmail, setResetEmail] = useState('')
  const [resetFeedback, setResetFeedback] = useState(null)

  const targetUser = pendingUser || currentUser

  // Clear state when modal appears or user changes
  useEffect(() => {
    setPin('')
    setErrorMsg('')
    setShowForgot(false)
    setResetFeedback(null)
    if (targetUser) {
      setResetEmail(targetUser.email)
    }
  }, [isPasscodeLocked, targetUser?.id])

  // Physical keyboard listener
  useEffect(() => {
    if (!isPasscodeLocked || showForgot) return

    const handleKeyDown = (e) => {
      if (/^[0-9]$/.test(e.key)) {
        handleDigit(e.key)
      } else if (e.key === 'Backspace') {
        handleBackspace()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isPasscodeLocked, pin, showForgot])

  if (!isPasscodeLocked) return null

  const handleDigit = (digit) => {
    if (pin.length < 4) {
      const nextPin = pin + digit
      setPin(nextPin)
      setErrorMsg('')

      if (nextPin.length === 4) {
        // Auto-verify on 4th digit
        setTimeout(() => {
          const res = verifyPasscode(nextPin)
          if (!res.success) {
            setErrorMsg(res.error || 'Incorrect PIN')
            setPin('')
          }
        }, 150)
      }
    }
  }

  const handleBackspace = () => {
    setPin(prev => prev.slice(0, -1))
    setErrorMsg('')
  }

  const handleResetSubmit = (e) => {
    e.preventDefault()
    const result = requestPasscodeReset(resetEmail)
    setResetFeedback(result)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative bg-surface rounded-3xl shadow-2xl border border-border w-full max-w-sm p-6 overflow-hidden animate-in zoom-in-95 duration-150 text-center">
        
        {!showForgot ? (
          <div>
            {/* User Avatar & Lock Icon */}
            <div className="relative mx-auto w-16 h-16 rounded-2xl bg-status-success-bg text-status-success-text flex items-center justify-center font-bold text-xl mb-3 shadow-inner">
              {targetUser?.avatar}
              <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-xs">
                <Lock className="w-3.5 h-3.5" />
              </div>
            </div>

            <h3 className="text-lg font-extrabold text-ink-primary">
              {targetUser?.name}
            </h3>
            <p className="text-xs text-ink-secondary mt-0.5">
              Enter 4-digit salesperson passcode to unlock
            </p>

            {/* 4 PIN Dots */}
            <div className="flex justify-center gap-4 my-5">
              {[0, 1, 2, 3].map((idx) => {
                const filled = pin.length > idx
                return (
                  <div
                    key={idx}
                    className={`w-4 h-4 rounded-full transition-all duration-150 ${
                      filled
                        ? 'bg-primary scale-110'
                        : 'border-2 border-border bg-subtle'
                    }`}
                  />
                )
              })}
            </div>

            {/* Error Message */}
            {errorMsg && (
              <p className="text-xs font-bold text-status-danger-text mb-2 animate-bounce">
                {errorMsg}
              </p>
            )}

            {/* Touch Keypad (0-9) */}
            <div className="grid grid-cols-3 gap-2.5 my-3 max-w-[260px] mx-auto">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleDigit(digit)}
                  className="w-16 h-14 mx-auto rounded-2xl bg-subtle hover:bg-subtle text-ink-primary text-xl font-bold transition-all touch-manipulation active:scale-95 flex items-center justify-center shadow-2xs"
                >
                  {digit}
                </button>
              ))}
              
              <button
                type="button"
                onClick={() => setPin('')}
                className="w-16 h-14 mx-auto rounded-2xl text-ink-muted hover:text-ink-secondary text-xs font-bold transition-all touch-manipulation active:scale-95 flex items-center justify-center"
              >
                Clear
              </button>

              <button
                type="button"
                onClick={() => handleDigit('0')}
                className="w-16 h-14 mx-auto rounded-2xl bg-subtle hover:bg-subtle text-ink-primary text-xl font-bold transition-all touch-manipulation active:scale-95 flex items-center justify-center shadow-2xs"
              >
                0
              </button>

              <button
                type="button"
                onClick={handleBackspace}
                className="w-16 h-14 mx-auto rounded-2xl text-ink-secondary hover:text-ink-primary transition-all touch-manipulation active:scale-95 flex items-center justify-center"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>

            {/* Forgot Passcode Link */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowForgot(true)}
                className="text-xs font-semibold text-status-success-text hover:underline touch-manipulation"
              >
                Forgot Passcode?
              </button>
            </div>
          </div>
        ) : (
          /* Forgot Passcode Email Reset Flow */
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-subtle text-accent flex items-center justify-center mx-auto">
              <Mail className="w-6 h-6" />
            </div>

            <div>
              <h3 className="text-base font-bold text-ink-primary">Reset Sales Passcode</h3>
              <p className="text-xs text-ink-secondary mt-1">
                Enter your staff registered email to receive passcode recovery instructions.
              </p>
            </div>

            {resetFeedback && (
              <div className={`p-3 rounded-xl text-xs text-left ${resetFeedback.success ? 'bg-status-success-bg text-status-success-text border border-border' : 'bg-status-danger-bg text-status-danger-text border border-border'}`}>
                <div className="flex items-center gap-1.5 font-bold mb-0.5">
                  {resetFeedback.success ? <CheckCircle2 className="w-4 h-4 text-status-success-text" /> : <AlertCircle className="w-4 h-4 text-status-danger-text" />}
                  <span>{resetFeedback.success ? 'Email Sent' : 'Reset Failed'}</span>
                </div>
                <p>{resetFeedback.message || resetFeedback.error}</p>
              </div>
            )}

            <form onSubmit={handleResetSubmit} className="space-y-3 text-left">
              <div>
                <label className="block text-xs font-bold text-ink-secondary mb-1">Staff Email:</label>
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  className="w-full text-xs px-3 py-2 bg-subtle border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-accent/30 min-h-[44px]"
                  placeholder="name@omedla.com"
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                size="md"
                className="w-full font-bold min-h-[44px]"
              >
                Send Reset Link
              </Button>
            </form>

            <button
              type="button"
              onClick={() => {
                setShowForgot(false)
                setResetFeedback(null)
              }}
              className="inline-flex items-center gap-1 text-xs font-bold text-ink-secondary hover:text-ink-primary touch-manipulation pt-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to PIN Pad</span>
            </button>
          </div>
        )}

      </div>
    </div>
  )
}
