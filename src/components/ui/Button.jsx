import React from 'react'
import { cn } from '../../lib/utils'

export function Button({
  children,
  className,
  variant = 'primary',
  size = 'md',
  disabled = false,
  type = 'button',
  onClick,
  ...props
}) {
  const baseStyles =
    'inline-flex items-center justify-center font-medium transition-colors select-none touch-manipulation focus:outline-none focus:ring-2 focus:ring-accent/30 disabled:opacity-50 disabled:pointer-events-none rounded-xl active:scale-[0.98]'

  const variants = {
    primary: 'bg-primary text-primary-foreground hover:opacity-90',
    secondary: 'bg-surface hover:bg-subtle text-ink-primary border border-border',
    outline: 'bg-surface hover:bg-subtle text-ink-primary border border-border',
    ghost: 'hover:bg-subtle text-ink-secondary hover:text-ink-primary',
    danger: 'bg-status-danger-text text-white hover:opacity-90',
  }

  const sizes = {
    sm: 'text-xs px-3 py-2 min-h-[36px] gap-1.5',
    md: 'text-sm px-4 py-2.5 min-h-[44px] gap-2',
    lg: 'text-base px-5 py-3 min-h-[48px] gap-2.5',
  }

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={cn(baseStyles, variants[variant] || variants.primary, sizes[size], className)}
      {...props}
    >
      {children}
    </button>
  )
}
