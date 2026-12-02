import React from 'react'
import { cn } from '../../lib/utils'

export function Badge({ children, variant = 'default', className, ...props }) {
  const variants = {
    default: 'bg-subtle text-ink-secondary border-border',
    success: 'bg-status-success-bg text-status-success-text border-transparent',
    warning: 'bg-status-warning-bg text-status-warning-text border-transparent',
    danger: 'bg-status-danger-bg text-status-danger-text border-transparent',
    info: 'bg-subtle text-accent border-border',
    purple: 'bg-subtle text-ink-primary border-border',
    outline: 'bg-surface text-ink-secondary border-border',
  }

  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border',
        variants[variant] || variants.default,
        className
      )}
      {...props}
    >
      {children}
    </span>
  )
}
