'use client'

import { Check, RotateCcw } from 'lucide-react'
import { AnimatePresence, LayoutGroup, motion, useInView, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']

interface DemoPost {
  id: string
  title: string
  brand: string
  color: string
  time: string
}

const POSTS: DemoPost[] = [
  { id: 'a', title: 'Autumn menu launch', brand: 'Blue Fern Café', color: '#1F8A5B', time: '9:00' },
  {
    id: 'b',
    title: '6-week challenge',
    brand: 'Northgate Fitness',
    color: '#E2532D',
    time: '12:00',
  },
  {
    id: 'c',
    title: 'Niacinamide explained',
    brand: 'Lumen Skincare',
    color: '#8B5CF6',
    time: '17:00',
  },
]

/** Steps: 0 initial → 1 lift → 2 settle on Thursday → 3 client approves. */
const FINAL_STEP = 3
const STEP_MS = [1100, 900, 1300]

export function HeroDemo() {
  const ref = useRef<HTMLDivElement>(null)
  const isInView = useInView(ref, { once: true, margin: '-80px' })
  const reduceMotion = useReducedMotion()
  const [animatedStep, setStep] = useState(0)
  const [run, setRun] = useState(0)
  const step = reduceMotion ? FINAL_STEP : animatedStep

  useEffect(() => {
    if (!isInView || reduceMotion) return
    const timers: ReturnType<typeof setTimeout>[] = []
    let elapsed = 0
    STEP_MS.forEach((ms, i) => {
      elapsed += ms
      timers.push(setTimeout(() => setStep(i + 1), elapsed))
    })
    return () => timers.forEach(clearTimeout)
  }, [isInView, reduceMotion, run])

  const dayOf = (id: string) => (id === 'a' ? (step >= 2 ? 3 : 1) : id === 'b' ? 0 : 2)
  const isApproved = step >= FINAL_STEP

  return (
    <div
      ref={ref}
      className="relative"
      aria-label="Animated example: a post is moved to Thursday on the calendar and the client approves it"
    >
      <div className="border-border bg-surface shadow-pop rounded-2xl border p-4">
        <div className="mb-3 flex items-center justify-between">
          <p className="font-display text-[15px] font-semibold">This week</p>
          <button
            type="button"
            onClick={() => {
              setStep(0)
              setRun((r) => r + 1)
            }}
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-[12px]"
            aria-label="Replay animation"
          >
            <RotateCcw className="size-3.5" /> Replay
          </button>
        </div>
        <LayoutGroup>
          <div className="grid grid-cols-5 gap-2">
            {DAYS.map((d, dayIndex) => (
              <div
                key={d}
                className={cn(
                  'border-border min-h-44 rounded-lg border p-1.5 transition-colors',
                  step === 1 &&
                    dayIndex === 3 &&
                    'border-signal-300 bg-signal-50 dark:bg-signal-500/10',
                )}
              >
                <p className="text-muted-foreground mb-1.5 px-1 text-[11px] font-medium">{d}</p>
                {POSTS.filter((p) => dayOf(p.id) === dayIndex).map((p) => {
                  const isLifted = p.id === 'a' && step === 1
                  const approved = p.id === 'a' && isApproved
                  return (
                    <motion.div
                      key={p.id}
                      layoutId={`hero-${p.id}`}
                      animate={
                        isLifted
                          ? {
                              scale: 1.06,
                              rotate: -2,
                              y: -6,
                              boxShadow: '0 14px 30px -8px rgb(24 24 27 / 0.35)',
                            }
                          : {
                              scale: 1,
                              rotate: 0,
                              y: 0,
                              boxShadow: '0 1px 2px rgb(24 24 27 / 0.06)',
                            }
                      }
                      transition={{ type: 'spring', stiffness: 380, damping: 26 }}
                      className={cn(
                        'bg-surface border-border rounded-md border border-l-[3px] p-1.5 text-[11px]',
                        approved
                          ? 'border-l-emerald-500'
                          : p.id === 'a'
                            ? 'border-l-sky-500'
                            : 'border-l-zinc-300',
                      )}
                    >
                      <span className="flex items-center gap-1">
                        <span
                          className="size-1.5 rounded-full"
                          style={{ backgroundColor: p.color }}
                          aria-hidden
                        />
                        <span className="text-muted-foreground tabular">{p.time}</span>
                      </span>
                      <span className="mt-0.5 block leading-tight font-medium">{p.title}</span>
                      <AnimatePresence>
                        {approved && (
                          <motion.span
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            className="mt-1 flex items-center gap-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-300"
                          >
                            <Check className="size-3" /> Approved
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  )
                })}
              </div>
            ))}
          </div>
        </LayoutGroup>
      </div>
      <AnimatePresence>
        {isApproved && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 24 }}
            className="border-border bg-surface shadow-pop absolute -bottom-6 left-6 flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-[13px]"
          >
            <span className="flex size-7 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              <Check className="size-4" />
            </span>
            <span>
              <span className="font-medium">Maya approved</span> “Autumn menu launch”
              <span className="text-muted-foreground block text-[11.5px]">
                via review link · just now
              </span>
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
