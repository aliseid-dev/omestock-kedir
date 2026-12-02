import React, { useState, useEffect, useRef } from 'react'
import { useSignIn, useSignUp } from '@clerk/clerk-react'
import { motion, AnimatePresence, useReducedMotion, useAnimationControls } from 'framer-motion'
import { Loader2, AlertCircle, Eye, EyeOff, ShieldCheck, User, X } from 'lucide-react'

/** 6-box single-character OTP input with auto-advance, backspace, and paste support. */
function OtpCodeInput({ value = '', onChange, hasError = false, autoFocus = false }) {
  const inputRefs = useRef([])
  const chars = Array.from({ length: 6 }, (_, i) => value[i] || '')

  const handleChange = (index, e) => {
    const raw = e.target.value.replace(/\s+/g, '')
    if (!raw) {
      const next = [...chars]
      next[index] = ''
      onChange(next.join(''))
      return
    }

    // Handle multi-character input / mobile autofill
    if (raw.length > 1) {
      const pasted = raw.slice(0, 6)
      onChange(pasted)
      const targetIdx = Math.min(pasted.length, 5)
      inputRefs.current[targetIdx]?.focus()
      return
    }

    const next = [...chars]
    next[index] = raw.slice(-1)
    onChange(next.join(''))
    if (index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace') {
      if (!chars[index] && index > 0) {
        e.preventDefault()
        const next = [...chars]
        next[index - 1] = ''
        onChange(next.join(''))
        inputRefs.current[index - 1]?.focus()
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault()
      inputRefs.current[index - 1]?.focus()
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault()
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handlePaste = (e) => {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text').replace(/\s+/g, '').slice(0, 6)
    if (!pasted) return
    onChange(pasted)
    const targetIdx = Math.min(pasted.length, 5)
    inputRefs.current[targetIdx]?.focus()
  }

  return (
    <div className="grid grid-cols-6 gap-2 sm:gap-2.5" onPaste={handlePaste}>
      {chars.map((char, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputRefs.current[idx] = el
          }}
          type="text"
          inputMode="numeric"
          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
          maxLength={6}
          autoFocus={autoFocus && idx === 0}
          value={char}
          onChange={(e) => handleChange(idx, e)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onFocus={(e) => e.target.select()}
          aria-label={`Verification digit ${idx + 1}`}
          className={`w-full h-12 sm:h-13 text-center font-mono text-lg sm:text-xl font-bold rounded-xl border bg-subtle focus:bg-surface focus:outline-none transition-all ${
            hasError
              ? 'border-border focus:border-status-danger-text focus:ring-2 focus:ring-status-danger-text/20'
              : 'border-border focus:border-accent focus:ring-2 focus:ring-accent/30'
          }`}
        />
      ))}
    </div>
  )
}

export function AuthPage() {
  const { isLoaded: signInLoaded, signIn, setActive: setSignInActive } = useSignIn()
  const { isLoaded: signUpLoaded, signUp, setActive: setSignUpActive } = useSignUp()

  // Reduced motion preference
  const shouldReduceMotion = useReducedMotion()

  // Animation controls for crisp error shake
  const formShakeControls = useAnimationControls()
  const [errorCount, setErrorCount] = useState(0)

  const [isSignUp, setIsSignUp] = useState(false)
  const [direction, setDirection] = useState(1) // 1 = to signup, -1 = to signin

  // Bouncy mode switch handler
  const handleSwitchMode = (targetSignUp) => {
    setDirection(targetSignUp ? 1 : -1)
    setIsSignUp(targetSignUp)
    setForgotPasswordStep('')
    setError('')
  }
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // Remember me & returning user state
  const [rememberMe, setRememberMe] = useState(true)
  const [isReturningUser, setIsReturningUser] = useState(false)

  useEffect(() => {
    try {
      const savedEmail = localStorage.getItem('omestock_remembered_email')
      if (savedEmail) {
        setEmail(savedEmail)
        setIsReturningUser(true)
      }
    } catch {
      // Ignore localStorage exceptions in private browsing
    }
  }, [])

  // Sign up email verification step state
  const [pendingVerification, setPendingVerification] = useState(false)
  const [code, setCode] = useState('')

  // 2-Factor Authentication (MFA / Second Factor) state
  const [pendingSecondFactor, setPendingSecondFactor] = useState(false)
  const [secondFactorCode, setSecondFactorCode] = useState('')
  const [secondFactorStrategy, setSecondFactorStrategy] = useState('')
  const [availableSecondFactors, setAvailableSecondFactors] = useState([])
  const [secondFactorHint, setSecondFactorHint] = useState('')

  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [error, setError] = useState('')

  // Forgot password flow state: '' | 'request' | 'reset'
  const [forgotPasswordStep, setForgotPasswordStep] = useState('')
  const [resetEmail, setResetEmail] = useState('')
  const [resetCode, setResetCode] = useState('')
  const [newResetPassword, setNewResetPassword] = useState('')
  const [showResetPassword, setShowResetPassword] = useState(false)

  // Auto-trigger password reset email code if redirected from ProfilePage
  useEffect(() => {
    if (!signInLoaded || !signIn) return
    let pendingEmail = ''
    try {
      pendingEmail = sessionStorage.getItem('omestock_reset_pw_email') || ''
      if (pendingEmail) {
        sessionStorage.removeItem('omestock_reset_pw_email')
      }
    } catch {}

    if (pendingEmail) {
      setResetEmail(pendingEmail)
      setIsSignUp(false)
      setLoading(true)
      signIn
        .create({
          strategy: 'reset_password_email_code',
          identifier: pendingEmail.trim(),
        })
        .then(() => {
          setForgotPasswordStep('reset')
        })
        .catch((err) => {
          setForgotPasswordStep('request')
          triggerError(
            err?.errors?.[0]?.longMessage ||
              err?.errors?.[0]?.message ||
              'Could not send reset code automatically. Please try again.'
          )
        })
        .finally(() => {
          setLoading(false)
        })
    }
  }, [signInLoaded, signIn])

  const handleRequestPasswordReset = async (e) => {
    e.preventDefault()
    if (!signInLoaded) return
    setLoading(true)
    setError('')

    try {
      await signIn.create({
        strategy: 'reset_password_email_code',
        identifier: resetEmail.trim(),
      })
      setForgotPasswordStep('reset')
    } catch (err) {
      console.error('Password reset request error:', err)
      triggerError(
        err?.errors?.[0]?.longMessage ||
          err?.errors?.[0]?.message ||
          'Could not send reset code. Please check your email address.'
      )
    } finally {
      setLoading(false)
    }
  }

  const handleConfirmPasswordReset = async (e) => {
    e.preventDefault()
    if (!signInLoaded) return
    if (newResetPassword.length < 8) {
      triggerError('New password must be at least 8 characters.')
      return
    }
    setLoading(true)
    setError('')

    try {
      const result = await signIn.attemptFirstFactor({
        strategy: 'reset_password_email_code',
        code: resetCode.trim(),
        password: newResetPassword,
      })

      if (result.status === 'complete') {
        await setSignInActive({ session: result.createdSessionId })
      } else if (result.status === 'needs_second_factor') {
        setForgotPasswordStep('')
        setPendingSecondFactor(true)
      } else {
        triggerError('Could not complete password reset. Please try again.')
      }
    } catch (err) {
      console.error('Password reset confirm error:', err)
      triggerError(
        err?.errors?.[0]?.longMessage ||
          err?.errors?.[0]?.message ||
          'Invalid reset code or password. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  // Trigger error with reliable repeated shake feedback without unmounting form inputs
  const triggerError = (msg) => {
    setError(msg)
    setErrorCount((prev) => prev + 1)
  }

  // Effect to trigger horizontal shake on repeated failed attempts
  useEffect(() => {
    if (errorCount > 0 && !shouldReduceMotion) {
      formShakeControls.start({
        x: [-8, 8, -6, 6, -3, 3, 0],
        transition: { duration: 0.32, ease: 'easeInOut' },
      })
    }
  }, [errorCount, shouldReduceMotion, formShakeControls])

  // Handle Google OAuth Sign In / Sign Up seamlessly without extra Clerk UI
  const handleGoogleSignIn = async () => {
    setError('')
    setGoogleLoading(true)
    const redirectUrl = `${window.location.origin}/sso-callback`
    const redirectUrlComplete = `${window.location.origin}/`

    try {
      if (isSignUp) {
        if (!signUpLoaded) return
        await signUp.authenticateWithRedirect({
          strategy: 'oauth_google',
          redirectUrl,
          redirectUrlComplete,
          continueSignUpUrl: redirectUrl,
        })
      } else {
        if (!signInLoaded) return
        await signIn.authenticateWithRedirect({
          strategy: 'oauth_google',
          redirectUrl,
          redirectUrlComplete,
          continueSignUpUrl: redirectUrl,
        })
      }
    } catch (err) {
      console.error('Google OAuth error:', err)
      // If user doesn't have an account yet, seamlessly route to sign-up
      if (
        signUpLoaded &&
        (err?.errors?.[0]?.code === 'form_identifier_not_found' ||
          err?.errors?.[0]?.message?.toLowerCase().includes('not found'))
      ) {
        try {
          await signUp.authenticateWithRedirect({
            strategy: 'oauth_google',
            redirectUrl,
            redirectUrlComplete,
            continueSignUpUrl: redirectUrl,
          })
          return
        } catch (signUpErr) {
          console.error('Google SignUp fallback error:', signUpErr)
        }
      }
      triggerError(
        err?.errors?.[0]?.longMessage ||
          err?.errors?.[0]?.message ||
          'Failed to authenticate with Google. Please try again.'
      )
      setGoogleLoading(false)
    }
  }

  const persistRememberedEmail = (emailToSave) => {
    try {
      if (rememberMe && emailToSave) {
        localStorage.setItem('omestock_remembered_email', emailToSave.trim())
      } else {
        localStorage.removeItem('omestock_remembered_email')
      }
    } catch {
      // Ignore storage restrictions
    }
  }

  // Handle Sign In submission
  const handleSignIn = async (e) => {
    e.preventDefault()
    if (!signInLoaded) return
    setLoading(true)
    setError('')

    try {
      const result = await signIn.create({
        identifier: email.trim(),
        password,
      })

      if (result.status === 'complete') {
        persistRememberedEmail(email)
        await setSignInActive({ session: result.createdSessionId })
      } else if (result.status === 'needs_second_factor') {
        const factors = result.supportedSecondFactors || []
        setAvailableSecondFactors(factors)

        // Choose preferred strategy: totp (authenticator app) or phone_code or the first available
        const primaryFactor =
          factors.find((f) => f.strategy === 'totp') ||
          factors.find((f) => f.strategy === 'phone_code') ||
          factors[0]

        const strategy = primaryFactor?.strategy || 'totp'
        setSecondFactorStrategy(strategy)
        setSecondFactorCode('')

        if (strategy === 'phone_code' || strategy === 'email_code') {
          await signIn.prepareSecondFactor({
            strategy,
            ...(primaryFactor?.phoneNumberId ? { phoneNumberId: primaryFactor.phoneNumberId } : {}),
            ...(primaryFactor?.emailAddressId ? { emailAddressId: primaryFactor.emailAddressId } : {}),
          })
          setSecondFactorHint(
            strategy === 'phone_code'
              ? `Enter the verification code sent via SMS to ${primaryFactor?.safeIdentifier || 'your phone'}.`
              : `Enter the verification code sent to ${primaryFactor?.safeIdentifier || 'your email'}.`
          )
        } else if (strategy === 'totp') {
          setSecondFactorHint('Enter the 6-digit code from your authenticator app (e.g., Google Authenticator).')
        } else if (strategy === 'backup_code') {
          setSecondFactorHint('Enter one of your backup recovery codes.')
        } else {
          setSecondFactorHint('Enter your two-factor verification code.')
        }

        setPendingSecondFactor(true)
      } else {
        console.warn('Sign-in status requires additional step:', result)
        triggerError(`Additional verification required (${result.status}). Please check your account.`)
      }
    } catch (err) {
      console.error('Sign-in error:', err)
      const errCode = err?.errors?.[0]?.code || ''
      const errMsg = (err?.errors?.[0]?.message || '').toLowerCase()

      // Prevent account enumeration (OWASP): Normalize credential failures to a generic message
      const isCredentialError =
        errCode === 'form_identifier_not_found' ||
        errCode === 'form_password_incorrect' ||
        errCode === 'strategy_for_user_invalid' ||
        errCode === 'form_code_incorrect' ||
        errMsg.includes('not found') ||
        errMsg.includes('password') ||
        errMsg.includes('identifier') ||
        errMsg.includes('invalid')

      if (isCredentialError) {
        triggerError('Invalid email or password. Please try again.')
      } else {
        triggerError(
          err?.errors?.[0]?.longMessage ||
            err?.errors?.[0]?.message ||
            'Invalid email or password. Please try again.'
        )
      }
    } finally {
      setLoading(false)
    }
  }

  // Switch between available 2FA methods (e.g., TOTP vs SMS vs Backup Code)
  const handleSelectSecondFactorStrategy = async (strategy) => {
    setLoading(true)
    setError('')
    try {
      const factor = availableSecondFactors.find((f) => f.strategy === strategy)
      setSecondFactorStrategy(strategy)
      setSecondFactorCode('')

      if (strategy === 'phone_code' || strategy === 'email_code') {
        await signIn.prepareSecondFactor({
          strategy,
          ...(factor?.phoneNumberId ? { phoneNumberId: factor.phoneNumberId } : {}),
          ...(factor?.emailAddressId ? { emailAddressId: factor.emailAddressId } : {}),
        })
        setSecondFactorHint(
          strategy === 'phone_code'
            ? `Enter the SMS code sent to ${factor?.safeIdentifier || 'your phone'}.`
            : `Enter the verification code sent to ${factor?.safeIdentifier || 'your email'}.`
        )
      } else if (strategy === 'totp') {
        setSecondFactorHint('Enter the 6-digit code from your authenticator app.')
      } else if (strategy === 'backup_code') {
        setSecondFactorHint('Enter one of your backup recovery codes.')
      }
    } catch (err) {
      console.error('Error switching 2FA strategy:', err)
      triggerError(err?.errors?.[0]?.longMessage || err?.errors?.[0]?.message || 'Failed to switch verification method.')
    } finally {
      setLoading(false)
    }
  }

  // Verify 2FA Code
  const handleVerifySecondFactor = async (e) => {
    e.preventDefault()
    if (!signInLoaded) return
    setLoading(true)
    setError('')

    try {
      const res = await signIn.attemptSecondFactor({
        strategy: secondFactorStrategy,
        code: secondFactorCode.trim(),
      })

      if (res.status === 'complete') {
        persistRememberedEmail(email)
        await setSignInActive({ session: res.createdSessionId })
      } else {
        console.warn('Second factor verification status:', res.status)
        triggerError(`Verification status: ${res.status}. Please check your code.`)
      }
    } catch (err) {
      console.error('2FA verification error:', err)
      triggerError(
        err?.errors?.[0]?.longMessage ||
          err?.errors?.[0]?.message ||
          'Invalid verification code. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  // Handle Sign Up submission
  const handleSignUp = async (e) => {
    e.preventDefault()
    if (!signUpLoaded) return

    if (!firstName.trim()) {
      triggerError('First name is required.')
      return
    }

    setLoading(true)
    setError('')

    try {
      await signUp.create({
        firstName: firstName.trim(),
        lastName: lastName.trim() || undefined,
        emailAddress: email.trim(),
        password,
      })

      // Send verification code if required
      await signUp.prepareEmailAddressVerification({ strategy: 'email_code' })
      setPendingVerification(true)
    } catch (err) {
      console.error('Sign-up error:', err)
      triggerError(
        err?.errors?.[0]?.longMessage ||
          err?.errors?.[0]?.message ||
          'Failed to create account. Please check your details.'
      )
    } finally {
      setLoading(false)
    }
  }

  // Handle OTP Code Verification
  const handleVerifyCode = async (e) => {
    e.preventDefault()
    if (!signUpLoaded) return
    setLoading(true)
    setError('')

    try {
      const completeSignUp = await signUp.attemptEmailAddressVerification({
        code: code.trim(),
      })

      if (completeSignUp.status === 'complete') {
        await setSignUpActive({ session: completeSignUp.createdSessionId })
      } else {
        console.warn('Sign-up verification incomplete:', completeSignUp)
      }
    } catch (err) {
      console.error('Verification error:', err)
      triggerError(
        err?.errors?.[0]?.longMessage ||
          err?.errors?.[0]?.message ||
          'Invalid verification code. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  // Unique bouncy Framer Motion Variants
  const cardEntranceVariants = {
    hidden: {
      opacity: 0,
      y: shouldReduceMotion ? 0 : 40,
      scale: shouldReduceMotion ? 1 : 0.88,
    },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        type: 'spring',
        stiffness: 260,
        damping: 14,
        mass: 0.8,
        delay: 0.06,
      },
    },
  }

  const formModeVariants = {
    initial: (dir) => ({
      opacity: 0,
      x: shouldReduceMotion ? 0 : dir * 36,
      scale: shouldReduceMotion ? 1 : 0.96,
    }),
    animate: {
      opacity: 1,
      x: 0,
      scale: 1,
      transition: {
        type: 'spring',
        stiffness: 420,
        damping: 22,
        mass: 0.65,
      },
    },
    exit: (dir) => ({
      opacity: 0,
      x: shouldReduceMotion ? 0 : -dir * 24,
      scale: shouldReduceMotion ? 1 : 0.97,
      transition: {
        duration: 0.08,
        ease: 'easeIn',
      },
    }),
  }

  const buttonMotionProps = {
    whileHover: shouldReduceMotion ? undefined : { scale: 1.02, y: -1 },
    whileTap: shouldReduceMotion ? undefined : { scale: 0.96, y: 1 },
    transition: { type: 'spring', stiffness: 450, damping: 14 },
  }

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-2 bg-surface text-ink-primary selection:bg-primary selection:text-primary-foreground">
      {/* ── Left Side (50% Split): Deep shade, name, logo matching text size, and short simple description ── */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4 }}
        className="bg-primary text-primary-foreground p-8 sm:p-12 lg:p-16 flex flex-col justify-between"
      >
        {/* Brand: Logo with bouncy playful spring entrance */}
        <div className="flex items-center gap-2.5">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.2, rotate: -25 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 12, delay: 0.08 }}
            className="w-6 h-6 rounded-md bg-primary text-primary-foreground flex items-center justify-center font-bold text-xs shrink-0 shadow-md shadow-blue-500/25"
          >
            O
          </motion.div>
          <motion.span
            initial={shouldReduceMotion ? false : { opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 14, delay: 0.14 }}
            className="text-xl font-bold tracking-tight text-white leading-none"
          >
            OMESTOCK
          </motion.span>
        </div>

        {/* Short simple description with bouncy entrance */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 28, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 240, damping: 15, delay: 0.22 }}
          className="my-12 lg:my-0 max-w-sm space-y-2"
        >
          <h1 className="text-2xl sm:text-3xl font-semibold text-white tracking-tight">
            Inventory & Point of Sale
          </h1>
          <p className="text-sm text-ink-muted leading-relaxed">
            Manage stock, track staff sales, and process transactions in real time.
          </p>
        </motion.div>

        {/* Footer */}
        <div className="text-xs text-ink-secondary">
          Powered by <span className="text-ink-muted font-medium">OMEDLA</span>
        </div>
      </motion.div>

      {/* ── Right Side (50% Split): Authentication Form ── */}
      <div className="relative flex flex-col justify-center items-center p-8 sm:p-12 lg:p-16 bg-surface min-h-screen overflow-hidden">
        {/* Floating Error Notification (Zero layout shift: positioned absolute above components) */}
        <div className="absolute top-6 left-6 right-6 flex justify-center pointer-events-none z-30">
          <AnimatePresence>
            {error && (
              <motion.div
                key="floating-error-banner"
                initial={{ opacity: 0, y: shouldReduceMotion ? 0 : -10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: shouldReduceMotion ? 0 : -10, scale: 0.98 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="pointer-events-auto w-full max-w-sm p-3.5 rounded-xl bg-status-danger-bg border border-border text-status-danger-text text-xs shadow-lg shadow-rose-900/10 flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 text-status-danger-text shrink-0 mt-0.5" />
                <div className="flex-1">
                  <span className="leading-relaxed font-medium">{error}</span>
                  {isSignUp && (error.toLowerCase().includes('already') || error.toLowerCase().includes('exists')) && (
                    <button
                      type="button"
                      onClick={() => handleSwitchMode(false)}
                      className="mt-1.5 block font-bold text-accent hover:underline cursor-pointer"
                    >
                      Already registered? Click here to Sign In &rarr;
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setError('')}
                  className="text-status-danger-text hover:text-status-danger-text p-0.5 rounded cursor-pointer transition-colors"
                  aria-label="Dismiss error"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <motion.div
          initial="hidden"
          animate="visible"
          variants={cardEntranceVariants}
          className="w-full max-w-sm"
        >
          {/* Header on form with snappy, immediate bounce on toggle */}
          <div className="mb-6 overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.div
                key={isSignUp ? 'signup-header' : 'signin-header'}
                initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96, y: direction * 10 }}
                animate={{
                  opacity: 1,
                  scale: 1,
                  y: 0,
                  transition: { type: 'spring', stiffness: 460, damping: 20, mass: 0.6 },
                }}
                exit={shouldReduceMotion ? false : {
                  opacity: 0,
                  scale: 0.96,
                  y: -direction * 8,
                  transition: { duration: 0.07, ease: 'easeIn' },
                }}
              >
                <h2 className="text-xl font-bold tracking-tight text-ink-primary">
                  {pendingSecondFactor
                    ? 'Two-Factor Authentication'
                    : pendingVerification
                    ? 'Verify your email'
                    : isSignUp
                    ? 'Create an account'
                    : 'Sign In'}
                </h2>
                <p className="text-xs text-ink-secondary mt-1">
                  {pendingSecondFactor
                    ? (secondFactorHint || 'Enter your verification code to complete sign-in.')
                    : pendingVerification
                    ? `Enter the verification code sent to ${email}`
                    : isSignUp
                    ? 'Enter your details below to get started.'
                    : 'Enter your credentials to access your store.'}
                </p>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Form Container with Crisp Error Shake and Fluid Spring Layout morphing */}
          <motion.div
            layout
            transition={shouldReduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 320, damping: 24 }}
            animate={formShakeControls}
          >
            <AnimatePresence mode="wait" custom={direction}>
              {pendingSecondFactor ? (
                /* 2-Factor Authentication (MFA) Step */
                <motion.form
                  key="form-mfa"
                  onSubmit={handleVerifySecondFactor}
                  custom={direction}
                  variants={formModeVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="space-y-4"
                >
                  <div className="text-center mb-4">
                    <div className="w-12 h-12 rounded-2xl bg-subtle text-accent flex items-center justify-center mx-auto mb-3 border border-border shadow-sm">
                      <ShieldCheck className="w-6 h-6" />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-ink-secondary uppercase tracking-wider mb-1.5">
                      {secondFactorStrategy === 'backup_code' ? 'Backup Code' : 'Verification Code'}
                    </label>
                    <input
                      type="text"
                      required
                      autoFocus
                      value={secondFactorCode}
                      onChange={(e) => setSecondFactorCode(e.target.value)}
                      placeholder={secondFactorStrategy === 'backup_code' ? 'Enter backup code' : 'Enter 6-digit code'}
                      className={`w-full px-4 py-2.5 rounded-xl border focus:outline-none text-center tracking-widest font-mono text-lg font-bold transition-colors ${
                        error
                          ? 'border-border focus:border-status-danger-text focus:ring-2 focus:ring-status-danger-text/20'
                          : 'border-border focus:ring-2 focus:ring-accent/30'
                      }`}
                    />
                  </div>

                  <motion.button
                    type="submit"
                    disabled={loading || !secondFactorCode.trim()}
                    {...buttonMotionProps}
                    className="w-full py-3 bg-primary hover:bg-primary disabled:opacity-50 text-primary-foreground font-semibold rounded-xl text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-blue-600/20"
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      {loading ? (
                        <motion.span
                          key="mfa-loading"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="flex items-center gap-2"
                        >
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Verifying...</span>
                        </motion.span>
                      ) : (
                        <motion.span
                          key="mfa-text"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                        >
                          Verify & Sign In
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.button>

                  {/* Alternative Factors Switch if more than 1 available */}
                  {availableSecondFactors.length > 1 && (
                    <div className="pt-2 text-center border-t border-border">
                      <p className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider mb-1.5">
                        Try another method
                      </p>
                      <div className="flex flex-wrap justify-center gap-1.5">
                        {availableSecondFactors.map((f, idx) => {
                          if (f.strategy === secondFactorStrategy) return null
                          const label =
                            f.strategy === 'totp'
                              ? 'Authenticator App'
                              : f.strategy === 'phone_code'
                              ? 'SMS Code'
                              : f.strategy === 'email_code'
                              ? 'Email Code'
                              : f.strategy === 'backup_code'
                              ? 'Backup Code'
                              : f.strategy
                          return (
                            <motion.button
                              key={idx}
                              type="button"
                              {...buttonMotionProps}
                              onClick={() => handleSelectSecondFactorStrategy(f.strategy)}
                              className="text-xs px-2.5 py-1 rounded-lg bg-subtle hover:bg-subtle text-ink-secondary font-medium cursor-pointer transition-colors"
                            >
                              Use {label}
                            </motion.button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPendingSecondFactor(false)
                        setSecondFactorCode('')
                        setError('')
                      }}
                      className="text-xs text-ink-secondary hover:text-ink-primary font-medium cursor-pointer"
                    >
                      Cancel and back to sign in
                    </button>
                  </div>
                </motion.form>
              ) : pendingVerification ? (
                /* Email Verification Step */
                <motion.form
                  key="form-verify"
                  onSubmit={handleVerifyCode}
                  custom={direction}
                  variants={formModeVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-xs font-bold text-ink-secondary uppercase tracking-wider mb-1.5">
                      Verification Code
                    </label>
                    <OtpCodeInput
                      value={code}
                      onChange={setCode}
                      hasError={Boolean(error)}
                      autoFocus
                    />
                  </div>

                  <motion.button
                    type="submit"
                    disabled={loading || !code.trim()}
                    {...buttonMotionProps}
                    className="w-full py-3 bg-primary hover:bg-primary disabled:opacity-50 text-primary-foreground font-semibold rounded-xl text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      {loading ? (
                        <motion.span
                          key="verify-loading"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="flex items-center gap-2"
                        >
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Verifying...</span>
                        </motion.span>
                      ) : (
                        <motion.span
                          key="verify-text"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                        >
                          Verify & Continue
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.button>

                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => setPendingVerification(false)}
                      className="text-xs text-ink-secondary hover:text-ink-primary font-medium cursor-pointer"
                    >
                      Back to registration
                    </button>
                  </div>
                </motion.form>
              ) : forgotPasswordStep ? (
                /* Forgot Password Flow (Step 1: Request Code, Step 2: Confirm Code + New Password) */
                <motion.div
                  key={`form-forgot-${forgotPasswordStep}`}
                  custom={direction}
                  variants={formModeVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="space-y-4"
                >
                  {forgotPasswordStep === 'request' ? (
                    <form onSubmit={handleRequestPasswordReset} className="space-y-4">
                      <div className="text-center sm:text-left">
                        <h3 className="text-base font-bold text-ink-primary">Reset your password</h3>
                        <p className="text-xs text-ink-secondary mt-1">
                          Enter your account email and we will send a 6-digit verification code.
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-ink-secondary uppercase tracking-wider mb-1.5">
                          Email Address
                        </label>
                        <input
                          type="email"
                          required
                          autoFocus
                          value={resetEmail}
                          onChange={(e) => setResetEmail(e.target.value)}
                          placeholder="name@company.com"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-accent/30 text-sm font-medium"
                        />
                      </div>

                      <motion.button
                        type="submit"
                        disabled={loading || !resetEmail.trim()}
                        {...buttonMotionProps}
                        className="w-full py-3 bg-primary hover:bg-primary disabled:opacity-50 text-primary-foreground font-semibold rounded-xl text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-blue-600/20"
                      >
                        {loading ? (
                          <span className="flex items-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Sending code...</span>
                          </span>
                        ) : (
                          <span>Send Reset Code</span>
                        )}
                      </motion.button>
                    </form>
                  ) : (
                    <form onSubmit={handleConfirmPasswordReset} className="space-y-4">
                      <div className="text-center sm:text-left">
                        <h3 className="text-base font-bold text-ink-primary">Enter verification code</h3>
                        <p className="text-xs text-ink-secondary mt-1">
                          Enter the code sent to <strong className="text-ink-secondary">{resetEmail}</strong> and choose a new password.
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-ink-secondary uppercase tracking-wider mb-1.5">
                          6-Digit Code
                        </label>
                        <OtpCodeInput
                          value={resetCode}
                          onChange={setResetCode}
                          hasError={Boolean(error)}
                          autoFocus
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-ink-secondary uppercase tracking-wider mb-1.5">
                          New Password
                        </label>
                        <div className="relative">
                          <input
                            type={showResetPassword ? 'text' : 'password'}
                            required
                            minLength={8}
                            value={newResetPassword}
                            onChange={(e) => setNewResetPassword(e.target.value)}
                            placeholder="Minimum 8 characters"
                            className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-accent/30 text-sm font-medium"
                          />
                          <button
                            type="button"
                            onClick={() => setShowResetPassword(!showResetPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-secondary cursor-pointer"
                          >
                            {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <motion.button
                        type="submit"
                        disabled={loading || !resetCode.trim() || newResetPassword.length < 8}
                        {...buttonMotionProps}
                        className="w-full py-3 bg-primary hover:bg-primary disabled:opacity-50 text-primary-foreground font-semibold rounded-xl text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-blue-600/20"
                      >
                        {loading ? (
                          <span className="flex items-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Resetting password...</span>
                          </span>
                        ) : (
                          <span>Reset Password &amp; Sign In</span>
                        )}
                      </motion.button>
                    </form>
                  )}

                  <div className="text-center pt-2 border-t border-border">
                    <button
                      type="button"
                      onClick={() => {
                        setForgotPasswordStep('')
                        setError('')
                      }}
                      className="text-xs text-ink-secondary hover:text-ink-primary font-semibold cursor-pointer"
                    >
                      Back to Sign In
                    </button>
                  </div>
                </motion.div>
              ) : isSignUp ? (
                /* Sign Up Form */
                <motion.div
                  key="form-signup"
                  custom={direction}
                  variants={formModeVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                >
                  {/* Single Social Login: Google */}
                  <div className="mb-5">
                    <motion.button
                      type="button"
                      disabled={googleLoading || loading}
                      onClick={handleGoogleSignIn}
                      {...buttonMotionProps}
                      className="w-full py-2.5 px-4 rounded-xl border border-border hover:bg-subtle text-ink-secondary font-semibold text-xs transition-colors flex items-center justify-center gap-2.5 cursor-pointer shadow-xs disabled:opacity-60"
                    >
                      {googleLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin text-ink-secondary" />
                      ) : (
                        <svg className="w-4 h-4" viewBox="0 0 24 24">
                          <path
                            fill="#4285F4"
                            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                          />
                        </svg>
                      )}
                      <span>Continue with Google</span>
                    </motion.button>
                  </div>

                  {/* Clean Divider */}
                  <div className="relative flex items-center justify-center mb-5">
                    <div className="border-t border-border w-full" />
                    <span className="bg-surface px-3 text-[11px] font-medium text-ink-muted uppercase tracking-wider shrink-0">
                      or with email
                    </span>
                    <div className="border-t border-border w-full" />
                  </div>

                  <form onSubmit={handleSignUp} className="space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-ink-secondary uppercase tracking-wider mb-1.5">
                          First Name <span className="text-status-danger-text">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          placeholder="First name"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-accent/30 text-sm font-medium transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-ink-secondary uppercase tracking-wider mb-1.5">
                          Last Name <span className="text-ink-muted font-normal text-[11px]">(Optional)</span>
                        </label>
                        <input
                          type="text"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          placeholder="Last name"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-border focus:outline-none focus:ring-2 focus:ring-accent/30 text-sm font-medium transition-colors"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-ink-secondary uppercase tracking-wider mb-1.5">
                        Email Address
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@example.com"
                        className={`w-full px-3.5 py-2.5 rounded-xl border focus:outline-none text-sm font-medium transition-colors ${
                          error
                            ? 'border-border focus:border-status-danger-text focus:ring-2 focus:ring-status-danger-text/20'
                            : 'border-border focus:ring-2 focus:ring-accent/30'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-ink-secondary uppercase tracking-wider mb-1.5">
                        Password
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Create a password"
                          className={`w-full px-3.5 py-2.5 pr-10 rounded-xl border focus:outline-none text-sm font-medium transition-colors ${
                            error
                              ? 'border-border focus:border-status-danger-text focus:ring-2 focus:ring-status-danger-text/20'
                              : 'border-border focus:ring-2 focus:ring-accent/30'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-secondary cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <motion.button
                      type="submit"
                      disabled={loading || !firstName.trim() || !email.trim() || !password}
                      {...buttonMotionProps}
                      className="w-full py-3 mt-1 bg-primary hover:bg-primary disabled:opacity-50 text-primary-foreground font-semibold rounded-xl text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-blue-600/20"
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        {loading ? (
                          <motion.span
                            key="signup-loading"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="flex items-center gap-2"
                          >
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Creating account...</span>
                          </motion.span>
                        ) : (
                          <motion.span
                            key="signup-text"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                          >
                            Sign Up
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </motion.button>

                    {/* Switch Link to Sign In */}
                    <div className="text-center pt-3 border-t border-border">
                      <p className="text-xs text-ink-secondary">
                        Already have an account?{' '}
                        <motion.button
                          type="button"
                          whileHover={shouldReduceMotion ? undefined : { scale: 1.12, y: -1 }}
                          whileTap={shouldReduceMotion ? undefined : { scale: 0.88, y: 1 }}
                          transition={{ type: 'spring', stiffness: 500, damping: 12 }}
                          onClick={() => handleSwitchMode(false)}
                          className="font-bold text-accent hover:text-accent hover:underline cursor-pointer inline-block ml-1"
                        >
                          Sign in
                        </motion.button>
                      </p>
                    </div>
                  </form>
                </motion.div>
              ) : (
                /* Sign In Form */
                <motion.div
                  key="form-signin"
                  custom={direction}
                  variants={formModeVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                >
                  {/* Single Social Login: Google */}
                  <div className="mb-5">
                    <motion.button
                      type="button"
                      disabled={googleLoading || loading}
                      onClick={handleGoogleSignIn}
                      {...buttonMotionProps}
                      className="w-full py-2.5 px-4 rounded-xl border border-border hover:bg-subtle text-ink-secondary font-semibold text-xs transition-colors flex items-center justify-center gap-2.5 cursor-pointer shadow-xs disabled:opacity-60"
                    >
                      {googleLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin text-ink-secondary" />
                      ) : (
                        <svg className="w-4 h-4" viewBox="0 0 24 24">
                          <path
                            fill="#4285F4"
                            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                          />
                        </svg>
                      )}
                      <span>Continue with Google</span>
                    </motion.button>
                  </div>

                  {/* Clean Divider */}
                  <div className="relative flex items-center justify-center mb-5">
                    <div className="border-t border-border w-full" />
                    <span className="bg-surface px-3 text-[11px] font-medium text-ink-muted uppercase tracking-wider shrink-0">
                      or with email
                    </span>
                    <div className="border-t border-border w-full" />
                  </div>

                  <form onSubmit={handleSignIn} className="space-y-3.5">
                    <AnimatePresence mode="wait">
                      {isReturningUser ? (
                        <motion.div
                          key="returning-user-card"
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.2 }}
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <label className="block text-xs font-bold text-ink-secondary uppercase tracking-wider">
                              Account
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                setIsReturningUser(false)
                                setEmail('')
                              }}
                              className="text-xs font-bold text-accent hover:text-accent hover:underline cursor-pointer"
                            >
                              Use another account
                            </button>
                          </div>
                          <div className="flex items-center justify-between p-3 rounded-xl bg-subtle border border-border">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-8 h-8 rounded-lg bg-primary text-primary-foreground font-bold flex items-center justify-center text-xs shrink-0 shadow-xs">
                                {email ? email.charAt(0).toUpperCase() : <User className="w-4 h-4" />}
                              </div>
                              <div className="min-w-0">
                                <div className="text-[11px] font-semibold text-ink-muted uppercase tracking-wider">
                                  Welcome back
                                </div>
                                <div className="text-sm font-bold text-ink-primary truncate">{email}</div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setIsReturningUser(false)}
                              className="text-xs text-ink-secondary hover:text-ink-primary font-medium px-2 py-1 hover:bg-subtle rounded-md cursor-pointer shrink-0 transition-colors"
                            >
                              Edit
                            </button>
                          </div>
                        </motion.div>
                      ) : (
                        <motion.div
                          key="email-input-field"
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.2 }}
                        >
                          <label className="block text-xs font-bold text-ink-secondary uppercase tracking-wider mb-1.5">
                            Email Address
                          </label>
                          <input
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="name@example.com"
                            className={`w-full px-3.5 py-2.5 rounded-xl border focus:outline-none text-sm font-medium transition-colors ${
                              error
                                ? 'border-border focus:border-status-danger-text focus:ring-2 focus:ring-status-danger-text/20'
                                : 'border-border focus:ring-2 focus:ring-accent/30'
                            }`}
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <div>
                      <label className="block text-xs font-bold text-ink-secondary uppercase tracking-wider mb-1.5">
                        Password
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          autoFocus={isReturningUser}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className={`w-full px-3.5 py-2.5 pr-10 rounded-xl border focus:outline-none text-sm font-medium transition-colors ${
                            error
                              ? 'border-border focus:border-status-danger-text focus:ring-2 focus:ring-status-danger-text/20'
                              : 'border-border focus:ring-2 focus:ring-accent/30'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink-secondary cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Remember Me & Forgot Password */}
                    <div className="flex items-center justify-between text-xs text-ink-secondary pt-0.5">
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="w-4 h-4 rounded border-border text-accent focus:ring-accent/30 cursor-pointer"
                        />
                        <span className="font-medium text-ink-secondary">Remember me on this device</span>
                      </label>

                      <button
                        type="button"
                        onClick={() => {
                          setResetEmail(email)
                          setResetCode('')
                          setNewResetPassword('')
                          setError('')
                          setForgotPasswordStep('request')
                        }}
                        className="text-xs font-semibold text-accent hover:text-accent cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>

                    <motion.button
                      type="submit"
                      disabled={loading || !email.trim() || !password}
                      {...buttonMotionProps}
                      className="w-full py-3 mt-1 bg-primary hover:bg-primary disabled:opacity-50 text-primary-foreground font-semibold rounded-xl text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-blue-600/20"
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        {loading ? (
                          <motion.span
                            key="signin-loading"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="flex items-center gap-2"
                          >
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Signing in...</span>
                          </motion.span>
                        ) : (
                          <motion.span
                            key="signin-text"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                          >
                            Sign In
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </motion.button>

                    {/* Bottom Switch Link to Sign Up */}
                    <div className="text-center pt-3 border-t border-border">
                      <p className="text-xs text-ink-secondary">
                        Don't have an account?{' '}
                        <motion.button
                          type="button"
                          whileHover={shouldReduceMotion ? undefined : { scale: 1.12, y: -1 }}
                          whileTap={shouldReduceMotion ? undefined : { scale: 0.88, y: 1 }}
                          transition={{ type: 'spring', stiffness: 500, damping: 12 }}
                          onClick={() => handleSwitchMode(true)}
                          className="font-bold text-accent hover:text-accent hover:underline cursor-pointer inline-block ml-1"
                        >
                          Sign up
                        </motion.button>
                      </p>
                    </div>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>
      </div>
    </div>
  )
}

export default AuthPage
