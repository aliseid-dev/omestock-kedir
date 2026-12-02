import React from 'react'
import { motion } from 'framer-motion'
import { Loader2 } from 'lucide-react'

export function LoadingScreen({ message = 'Loading...' }) {
  return (
    <div className="min-h-screen w-full bg-surface flex flex-col items-center justify-center p-6 select-none">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="flex flex-col items-center gap-4 text-center"
      >
        {/* Brand Logo with gentle calm spring pulse */}
        <motion.div
          animate={{
            scale: [1, 1.06, 1],
          }}
          transition={{
            duration: 1.8,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className="w-10 h-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center font-bold text-base shadow-md shadow-blue-600/20"
        >
          O
        </motion.div>

        {/* Brand name & minimal spinner */}
        <div className="space-y-1">
          <div className="text-sm font-bold tracking-tight text-ink-primary">
            OMESTOCK
          </div>
          <div className="flex items-center justify-center gap-2 text-xs text-ink-muted">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />
            <span>{message}</span>
          </div>
        </div>
      </motion.div>
    </div>
  )
}

export default LoadingScreen
