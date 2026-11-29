'use client'

import { ChevronLeft, ChevronRight, GripVertical, Plus } from 'lucide-react'
import { LayoutGroup, motion, useReducedMotion } from 'motion/react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { BrandDot, ChannelChips, STATUS_BAR, StatusBadge } from '@/components/posts/post-bits'
import { buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  addMonths,
  dayKey,
  defaultTimeOn,
  monthGrid,
  monthParam,
  moveToDay,
  parseMonthParam,
} from '@/lib/posts/calendar'
import type { PostChannel, PostStatus } from '@/lib/supabase/types'
import { useIsClient } from '@/lib/hooks/use-is-client'
import { cn } from '@/lib/utils'
import { reschedulePost } from '../posts/actions'

export interface CalendarPost {
  id: string
  title: string
  status: PostStatus
  channels: PostChannel[]
  scheduledAt: string | null
  brandName: string
  brandColor: string
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })

export function CalendarView({
  slug,
  month,
  brandParam,
  posts,
  unscheduled,
}: {
  slug: string
  month: string
  brandParam: string | null
  posts: CalendarPost[]
  unscheduled: CalendarPost[]
}) {
  const router = useRouter()
  const isClient = useIsClient()
  const reduceMotion = useReducedMotion()
  const anchor = parseMonthParam(month)
  const weeks = monthGrid(anchor)
  const today = dayKey(new Date())
  const [moved, setMoved] = useState<Record<string, string>>({})
  const [dragId, setDragId] = useState<string | null>(null)
  const [overDay, setOverDay] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  const effective = [...posts, ...unscheduled].map((p) => ({
    ...p,
    scheduledAt: moved[p.id] ?? p.scheduledAt,
  }))
  const byDay = new Map<string, typeof effective>()
  for (const p of effective) {
    if (!p.scheduledAt) continue
    const key = dayKey(new Date(p.scheduledAt))
    byDay.set(key, [...(byDay.get(key) ?? []), p])
  }
  for (const list of byDay.values())
    list.sort((a, b) => a.scheduledAt!.localeCompare(b.scheduledAt!))
  const tray = effective.filter((p) => !p.scheduledAt)

  const href = (m: Date) => {
    const q = new URLSearchParams({ month: monthParam(m) })
    if (brandParam) q.set('brand', brandParam)
    return `/w/${slug}/calendar?${q}`
  }

  function drop(day: string) {
    const post = effective.find((p) => p.id === dragId)
    setDragId(null)
    setOverDay(null)
    if (!post || post.status === 'published') return
    const next = post.scheduledAt ? moveToDay(post.scheduledAt, day) : defaultTimeOn(day)
    if (next === post.scheduledAt) return
    const previous = moved[post.id]
    setMoved((m) => ({ ...m, [post.id]: next }))
    startTransition(async () => {
      const result = await reschedulePost(slug, post.id, next)
      if (!result.ok) {
        setMoved((m) => {
          const copy = { ...m }
          if (previous) copy[post.id] = previous
          else delete copy[post.id]
          return copy
        })
        toast.error(result.error)
        return
      }
      toast.success(
        post.status === 'approved'
          ? 'Rescheduled. Approval kept (content unchanged).'
          : 'Rescheduled',
      )
      router.refresh()
    })
  }

  const monthLabel = anchor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  // Days and times depend on the viewer's time zone, so the grid renders after hydration.
  if (!isClient)
    return (
      <div
        className="skeleton h-[640px] rounded-xl"
        aria-busy="true"
        aria-label="Loading calendar"
      />
    )

  return (
    <LayoutGroup>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h2 className="font-display mr-2 text-lg font-semibold">{monthLabel}</h2>
        <Link
          href={href(addMonths(anchor, -1))}
          className={buttonVariants({ variant: 'secondary', size: 'icon-sm' })}
          aria-label="Previous month"
        >
          <ChevronLeft />
        </Link>
        <Link
          href={href(addMonths(anchor, 1))}
          className={buttonVariants({ variant: 'secondary', size: 'icon-sm' })}
          aria-label="Next month"
        >
          <ChevronRight />
        </Link>
        <Link href={href(new Date())} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
          Today
        </Link>
        <p className="text-muted-foreground ml-auto hidden text-[12.5px] md:block">
          Drag posts between days to reschedule.
        </p>
      </div>

      {/* Desktop month grid */}
      <Card className="hidden overflow-hidden md:block">
        <div className="border-border grid grid-cols-7 border-b">
          {WEEKDAYS.map((d) => (
            <div
              key={d}
              className="text-muted-foreground px-2 py-2 text-[11.5px] font-medium tracking-wide uppercase"
            >
              {d}
            </div>
          ))}
        </div>
        {weeks.map((week) => (
          <div
            key={dayKey(week[0]!)}
            className="border-border grid grid-cols-7 border-b last:border-b-0"
          >
            {week.map((day) => {
              const key = dayKey(day)
              const items = byDay.get(key) ?? []
              const isOther = day.getMonth() !== anchor.getMonth()
              return (
                <div
                  key={key}
                  onDragOver={(e) => {
                    if (!dragId) return
                    e.preventDefault()
                    if (overDay !== key) setOverDay(key)
                  }}
                  onDragLeave={() => overDay === key && setOverDay(null)}
                  onDrop={(e) => {
                    e.preventDefault()
                    drop(key)
                  }}
                  data-day={key}
                  className={cn(
                    'border-border group/day relative min-h-[118px] border-r p-1.5 transition-colors last:border-r-0',
                    isOther && 'bg-surface-muted/40',
                    overDay === key &&
                      'bg-signal-50 ring-signal-300 dark:bg-signal-500/10 ring-2 ring-inset',
                  )}
                >
                  <div className="mb-1 flex items-center justify-between">
                    <span
                      className={cn(
                        'tabular inline-flex size-6 items-center justify-center rounded-full text-[12px]',
                        key === today
                          ? 'bg-accent font-semibold text-white'
                          : isOther
                            ? 'text-muted-foreground/60'
                            : 'text-muted-foreground',
                      )}
                    >
                      {day.getDate()}
                    </span>
                    <Link
                      href={`/w/${slug}/posts/new?date=${key}${brandParam ? `&brand=${brandParam}` : ''}`}
                      className="text-muted-foreground hover:text-foreground rounded p-0.5 opacity-0 transition-opacity group-hover/day:opacity-100 focus-visible:opacity-100"
                      aria-label={`New post on ${day.toDateString()}`}
                    >
                      <Plus className="size-3.5" />
                    </Link>
                  </div>
                  <ul className="space-y-1">
                    {items.slice(0, 4).map((p) => (
                      <PostCard
                        key={p.id}
                        slug={slug}
                        post={p}
                        isDragging={dragId === p.id}
                        reduceMotion={!!reduceMotion}
                        onDragStart={() => setDragId(p.id)}
                        onDragEnd={() => {
                          setDragId(null)
                          setOverDay(null)
                        }}
                      />
                    ))}
                  </ul>
                  {items.length > 4 && (
                    <Link
                      href={`/w/${slug}/posts?from=${key}&to=${key}`}
                      className="text-muted-foreground hover:text-foreground mt-1 block px-1 text-[11.5px]"
                    >
                      +{items.length - 4} more
                    </Link>
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </Card>

      {/* Mobile agenda */}
      <div className="space-y-4 md:hidden">
        {weeks
          .flat()
          .filter((d) => d.getMonth() === anchor.getMonth() && byDay.has(dayKey(d)))
          .map((day) => (
            <section key={dayKey(day)}>
              <h3
                className={cn(
                  'mb-1.5 text-[12.5px] font-medium',
                  dayKey(day) === today ? 'text-accent' : 'text-muted-foreground',
                )}
              >
                {day.toLocaleDateString(undefined, {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'short',
                })}
              </h3>
              <ul className="space-y-1.5">
                {(byDay.get(dayKey(day)) ?? []).map((p) => (
                  <PostCard
                    key={p.id}
                    slug={slug}
                    post={p}
                    isDragging={false}
                    reduceMotion
                    isStatic
                  />
                ))}
              </ul>
            </section>
          ))}
        {byDay.size === 0 && (
          <Card className="text-muted-foreground p-6 text-center text-sm">
            No posts scheduled this month.
          </Card>
        )}
      </div>

      {tray.length > 0 && (
        <Card className="mt-6 p-4">
          <h3 className="text-[13px] font-medium">Unscheduled ({tray.length})</h3>
          <p className="text-muted-foreground mb-3 text-[12px]">
            Drag onto a day to schedule at 10:00 your time.
          </p>
          <ul className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
            {tray.map((p) => (
              <PostCard
                key={p.id}
                slug={slug}
                post={p}
                isDragging={dragId === p.id}
                reduceMotion={!!reduceMotion}
                onDragStart={() => setDragId(p.id)}
                onDragEnd={() => setDragId(null)}
              />
            ))}
          </ul>
        </Card>
      )}
    </LayoutGroup>
  )
}

function PostCard({
  slug,
  post,
  isDragging,
  reduceMotion,
  isStatic = false,
  onDragStart,
  onDragEnd,
}: {
  slug: string
  post: CalendarPost
  isDragging: boolean
  reduceMotion: boolean
  isStatic?: boolean
  onDragStart?: () => void
  onDragEnd?: () => void
}) {
  const canDrag = !isStatic && post.status !== 'published'
  return (
    <motion.li
      layoutId={isStatic || reduceMotion ? undefined : `post-${post.id}`}
      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
      animate={
        isDragging
          ? { scale: 1.04, rotate: -1.5, opacity: 0.55 }
          : { scale: 1, rotate: 0, opacity: 1 }
      }
    >
      <Link
        href={`/w/${slug}/posts/${post.id}`}
        draggable={canDrag}
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = 'move'
          e.dataTransfer.setData('text/plain', post.id)
          onDragStart?.()
        }}
        onDragEnd={onDragEnd}
        title={`${post.title} · ${post.brandName}`}
        className={cn(
          'border-border bg-surface hover:shadow-card group/card block rounded-md border border-l-[3px] px-2 py-1.5 text-[12px] shadow-xs transition-shadow',
          STATUS_BAR[post.status],
          canDrag && 'cursor-grab active:cursor-grabbing',
          post.status === 'published' && 'opacity-75',
        )}
      >
        <span className="flex items-center gap-1.5">
          <BrandDot color={post.brandColor} className="size-2" />
          {post.scheduledAt && (
            <span className="tabular text-muted-foreground">
              {timeFormat.format(new Date(post.scheduledAt))}
            </span>
          )}
          {canDrag && (
            <GripVertical
              className="text-muted-foreground/50 ml-auto size-3 opacity-0 group-hover/card:opacity-100"
              aria-hidden
            />
          )}
        </span>
        <span className="mt-0.5 block truncate font-medium">{post.title}</span>
        {isStatic && (
          <span className="mt-1 flex items-center gap-2">
            <ChannelChips channels={post.channels} />
            <StatusBadge status={post.status} className="ml-auto" />
          </span>
        )}
        <span className="sr-only">Status: {post.status.replace('_', ' ')}</span>
      </Link>
    </motion.li>
  )
}

export function NewPostButton({ slug, brand }: { slug: string; brand: string | null }) {
  return (
    <Link
      href={`/w/${slug}/posts/new${brand ? `?brand=${brand}` : ''}`}
      className={buttonVariants()}
    >
      <Plus /> New post
    </Link>
  )
}
