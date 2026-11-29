'use client'

import { Check, MessageSquare } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'

const ROWS = [
  {
    title: 'Autumn menu launch',
    brand: 'Blue Fern Café',
    color: '#1F8A5B',
    state: 'approved',
    note: 'Approved by Maya',
  },
  {
    title: '6-week strength challenge',
    brand: 'Northgate Fitness',
    color: '#E2532D',
    state: 'changes',
    note: '“Mention the start date”',
  },
  {
    title: 'Behind the formula',
    brand: 'Lumen Skincare',
    color: '#8B5CF6',
    state: 'review',
    note: 'With client',
  },
] as const

/** Decorative product glimpse on auth pages. Hidden on small screens and from assistive tech. */
export function AuthShowcase() {
  const shouldReduce = useReducedMotion()
  return (
    <aside aria-hidden className="bg-ink-950 relative hidden overflow-hidden lg:block">
      <div className="absolute inset-0 bg-[radial-gradient(55%_50%_at_75%_15%,rgb(49_86_245/0.35),transparent_70%)]" />
      <div className="absolute -bottom-24 -left-24 size-80 rounded-full bg-[radial-gradient(closest-side,rgb(255_176_32/0.18),transparent)]" />
      <div className="relative flex h-full flex-col justify-center px-14 xl:px-20">
        <p className="font-display text-[42px] leading-[1.06] font-bold tracking-tight text-white xl:text-[50px]">
          Plan with clients,
          <br />
          <span className="text-signal-300">not around them.</span>
        </p>
        <p className="mt-4 max-w-md text-[15px] text-zinc-400">
          A calendar per client, realistic previews and a review link they can approve from in
          seconds, with no login.
        </p>
        <div className="mt-12 max-w-lg space-y-2.5">
          {ROWS.map((r, i) => (
            <motion.div
              key={r.title}
              initial={{ opacity: 0, y: shouldReduce ? 0 : 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 + i * 0.3, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.03] px-4 py-3 text-[13px]"
            >
              <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: r.color }} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-zinc-100">{r.title}</span>
                <span className="block truncate text-[12px] text-zinc-500">{r.brand}</span>
              </span>
              <span
                className={
                  r.state === 'approved'
                    ? 'flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-300'
                    : r.state === 'changes'
                      ? 'flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-300'
                      : 'rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-medium text-sky-300'
                }
              >
                {r.state === 'approved' ? (
                  <Check className="size-3" />
                ) : r.state === 'changes' ? (
                  <MessageSquare className="size-3" />
                ) : null}
                {r.note}
              </span>
            </motion.div>
          ))}
        </div>
      </div>
    </aside>
  )
}
