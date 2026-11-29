'use client'

import { AlertTriangle, Check, RotateCcw } from 'lucide-react'
import { AnimatePresence, motion, useInView, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

const PAIRS = [
  {
    invoice: 'Coastline Produce · INV-1042',
    amount: 'A$482.00',
    bank: 'BPAY COASTLINE INV1042',
    kind: 'match',
  },
  {
    invoice: 'Bean Brothers · INV-1043',
    amount: 'A$1,265.00',
    bank: '2 × PART PAYMENT BEAN BROS',
    kind: 'match',
  },
  {
    invoice: 'Spotless Linen · INV-1044',
    amount: 'A$218.90',
    bank: 'TRANSFER SPOTLESS −A$168.90',
    kind: 'exception',
  },
  { invoice: 'Kitchen Pro · INV-1045', amount: 'A$899.00', bank: 'DD KITCHEN PRO', kind: 'match' },
] as const

/** Plays once in view: each invoice slides toward its bank line, then locks (✓) or is flagged (!). */
export function HeroDemo() {
  const ref = useRef<HTMLDivElement>(null)
  const isInView = useInView(ref, { once: true, margin: '-100px' })
  const shouldReduce = useReducedMotion()
  const [animatedStep, setStep] = useState(0)
  const [run, setRun] = useState(0)
  const step = shouldReduce ? PAIRS.length : animatedStep

  useEffect(() => {
    if (!isInView || shouldReduce) return
    const timers = PAIRS.map((_, i) => setTimeout(() => setStep(i + 1), 700 + i * 650))
    return () => timers.forEach(clearTimeout)
  }, [isInView, shouldReduce, run])

  const matched = PAIRS.slice(0, step).filter((p) => p.kind === 'match').length
  const flagged = PAIRS.slice(0, step).filter((p) => p.kind === 'exception').length

  return (
    <div ref={ref} aria-hidden className="relative">
      <div className="from-ledger-200/40 dark:from-ledger-500/15 absolute -inset-6 -z-10 rounded-[28px] bg-gradient-to-b to-transparent blur-2xl" />
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={isInView ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="border-border bg-surface overflow-hidden rounded-2xl border shadow-[0_40px_100px_-40px_rgb(15_23_42/0.45)]"
      >
        <div className="border-border flex items-center gap-3 border-b px-5 py-3">
          <span className="text-[13px] font-semibold">Blue Fern Café · November</span>
          <span className="ml-auto flex items-center gap-3 text-[12px]">
            <span className="tabular text-ledger-700 dark:text-ledger-300 flex items-center gap-1">
              <Check className="size-3.5" /> {matched} reconciled
            </span>
            <span className="tabular flex items-center gap-1 text-amber-700 dark:text-amber-400">
              <AlertTriangle className="size-3.5" /> {flagged} to review
            </span>
          </span>
        </div>
        <div className="grid grid-cols-[1fr_56px_1fr] gap-y-2 p-5 text-[13px]">
          <p className="text-muted-foreground pb-1 text-[11px] font-medium tracking-wide uppercase">
            Invoices
          </p>
          <span />
          <p className="text-muted-foreground pb-1 text-right text-[11px] font-medium tracking-wide uppercase">
            Bank lines
          </p>
          {PAIRS.map((p, i) => {
            const isDone = i < step
            const isException = p.kind === 'exception'
            return (
              <div key={p.invoice} className="contents">
                <motion.div
                  animate={isDone && !isException ? { x: 10 } : { x: 0 }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                  className={cn(
                    'flex items-center justify-between rounded-lg border px-3 py-2.5 transition-colors',
                    isDone
                      ? isException
                        ? 'border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-500/10'
                        : 'border-ledger-200 bg-ledger-50 dark:border-ledger-800 dark:bg-ledger-500/10'
                      : 'border-border',
                  )}
                >
                  <span className="truncate">{p.invoice}</span>
                  <span className="money ml-3 shrink-0">{p.amount}</span>
                </motion.div>
                <div className="flex items-center justify-center">
                  <AnimatePresence>
                    {isDone && (
                      <motion.span
                        initial={{ scale: 0, rotate: -30 }}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{ type: 'spring', bounce: 0.35, duration: 0.45 }}
                        className={cn(
                          'flex size-7 items-center justify-center rounded-full text-white',
                          isException ? 'bg-amber-500' : 'bg-ledger-600',
                        )}
                      >
                        {isException ? (
                          <AlertTriangle className="size-3.5" />
                        ) : (
                          <Check className="size-4" />
                        )}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                <motion.div
                  animate={isDone && !isException ? { x: -10 } : { x: 0 }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                  className={cn(
                    'truncate rounded-lg border px-3 py-2.5 text-right transition-colors',
                    isDone
                      ? isException
                        ? 'border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-500/10'
                        : 'border-ledger-200 bg-ledger-50 dark:border-ledger-800 dark:bg-ledger-500/10'
                      : 'border-border',
                  )}
                >
                  <span className="money">{p.bank}</span>
                </motion.div>
              </div>
            )
          })}
        </div>
        <AnimatePresence>
          {step >= 3 && (
            <motion.p
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="border-t border-amber-200 bg-amber-50 px-5 py-2.5 text-[12.5px] text-amber-800 dark:border-amber-900 dark:bg-amber-500/10 dark:text-amber-300"
            >
              Spotless Linen INV-1044 is <span className="money">A$50.00</span> short-paid. Added to
              the exception queue with suggested next steps.
            </motion.p>
          )}
        </AnimatePresence>
      </motion.div>
      {step === PAIRS.length && !shouldReduce && (
        <button
          type="button"
          tabIndex={-1}
          onClick={() => {
            setStep(0)
            setRun((r) => r + 1)
          }}
          className="text-muted-foreground hover:text-foreground absolute right-4 -bottom-9 inline-flex items-center gap-1 text-[12.5px]"
        >
          <RotateCcw className="size-3.5" /> Replay
        </button>
      )}
    </div>
  )
}
