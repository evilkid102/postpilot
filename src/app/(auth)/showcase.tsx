'use client'

import { Check } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'

const ROWS = [
  {
    left: 'Coastline Produce · INV-1042',
    right: 'BPAY COASTLINE · INV1042',
    amount: '$482.00',
    status: 'matched',
  },
  {
    left: 'Bean Brothers · INV-1043',
    right: '2 payments · part 1/2, 2/2',
    amount: '$1,265.00',
    status: 'split',
  },
  {
    left: 'Spotless Linen · INV-1044',
    right: 'TRANSFER SPOTLESS',
    amount: '−$50.00',
    status: 'short',
  },
] as const

/** Decorative product glimpse on auth pages. Hidden on small screens and from assistive tech. */
export function AuthShowcase() {
  const shouldReduce = useReducedMotion()
  return (
    <aside aria-hidden className="bg-ink-950 relative hidden overflow-hidden lg:block">
      <div className="absolute inset-0 bg-[radial-gradient(55%_50%_at_75%_15%,rgb(24_152_122/0.3),transparent_70%)]" />
      <div className="absolute inset-0 [background-image:linear-gradient(rgb(255_255_255)_1px,transparent_1px)] [background-size:100%_36px] opacity-[0.06]" />
      <div className="relative flex h-full flex-col justify-center px-14 xl:px-20">
        <p className="text-[42px] leading-[1.08] font-semibold tracking-tight text-white xl:text-[50px]">
          Reconcile in minutes.
          <br />
          <span className="text-ledger-300">Review only exceptions.</span>
        </p>
        <p className="mt-4 max-w-md text-[15px] text-slate-400">
          Reconly matches invoices to bank lines across every client and flags duplicates, partial
          payments and discrepancies, with reasons you can check.
        </p>
        <div className="mt-12 max-w-lg space-y-2.5">
          {ROWS.map((r, i) => (
            <motion.div
              key={r.left}
              initial={{ opacity: 0, x: shouldReduce ? 0 : -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.25 + i * 0.3, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 text-[13px]"
            >
              <span className="truncate text-slate-200">{r.left}</span>
              <span
                className={
                  r.status === 'matched'
                    ? 'bg-ledger-500 flex size-6 items-center justify-center rounded-full text-white'
                    : 'rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300'
                }
              >
                {r.status === 'matched' ? (
                  <Check className="size-3.5" />
                ) : r.status === 'split' ? (
                  'Split'
                ) : (
                  'Short'
                )}
              </span>
              <span className="truncate text-right text-slate-400">
                {r.right} <span className="money text-slate-200">{r.amount}</span>
              </span>
            </motion.div>
          ))}
        </div>
      </div>
    </aside>
  )
}
