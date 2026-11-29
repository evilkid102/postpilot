'use client'

import { Check } from 'lucide-react'
import { motion } from 'motion/react'
import { Badge, Dot, type BadgeTone } from '@/components/ui/badge'
import { CHANNEL_ORDER, CHANNELS } from '@/lib/posts/channels'
import { STATUS_META, type Tone } from '@/lib/posts/status'
import type { PostChannel, PostStatus } from '@/lib/supabase/types'
import { cn } from '@/lib/utils'

const TONE_TO_BADGE: Record<Tone, BadgeTone> = {
  neutral: 'neutral',
  info: 'blue',
  warning: 'amber',
  success: 'green',
  danger: 'red',
  accent: 'violet',
}

/** Status with a dot + label, never colour alone. */
export function StatusBadge({ status, className }: { status: PostStatus; className?: string }) {
  const meta = STATUS_META[status]
  return (
    <Badge tone={TONE_TO_BADGE[meta.tone]} className={className} title={meta.description}>
      <Dot />
      {meta.label}
    </Badge>
  )
}

/** Left border colour for calendar cards, keyed by status. */
export const STATUS_BAR: Record<PostStatus, string> = {
  draft: 'border-l-zinc-300 dark:border-l-zinc-600',
  internal_review: 'border-l-violet-500',
  client_review: 'border-l-sky-500',
  changes_requested: 'border-l-amber-500',
  approved: 'border-l-emerald-500',
  published: 'border-l-zinc-400 dark:border-l-zinc-500',
}

export function ChannelChips({
  channels,
  className,
}: {
  channels: PostChannel[]
  className?: string
}) {
  return (
    <span className={cn('inline-flex flex-wrap gap-1', className)}>
      {channels.map((c) => (
        <span
          key={c}
          title={CHANNELS[c].label}
          className="border-border bg-surface-muted text-muted-foreground inline-flex h-5 min-w-5 items-center justify-center rounded border px-1 text-[10px] font-semibold"
        >
          <span aria-hidden>{CHANNELS[c].short}</span>
          <span className="sr-only">{CHANNELS[c].label}</span>
        </span>
      ))}
    </span>
  )
}

export function ChannelPicker({
  value,
  onChange,
  disabled,
  idPrefix = 'ch',
}: {
  value: PostChannel[]
  onChange: (next: PostChannel[]) => void
  disabled?: boolean
  idPrefix?: string
}) {
  const toggle = (c: PostChannel) =>
    onChange(
      value.includes(c)
        ? value.filter((v) => v !== c)
        : CHANNEL_ORDER.filter((x) => x === c || value.includes(x)),
    )
  return (
    <div role="group" aria-label="Channels" className="flex flex-wrap gap-1.5">
      {CHANNEL_ORDER.map((c) => {
        const isOn = value.includes(c)
        return (
          <motion.button
            key={c}
            id={`${idPrefix}-${c}`}
            type="button"
            whileTap={{ scale: 0.95 }}
            aria-pressed={isOn}
            disabled={disabled}
            onClick={() => toggle(c)}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition-colors disabled:opacity-50',
              isOn
                ? 'border-signal-300 bg-signal-50 text-signal-700 dark:border-signal-700 dark:bg-signal-500/15 dark:text-signal-200'
                : 'border-border bg-surface text-muted-foreground hover:border-border-strong hover:text-foreground',
            )}
          >
            {isOn && <Check className="size-3.5" />}
            {CHANNELS[c].label}
          </motion.button>
        )
      })}
    </div>
  )
}

export function BrandDot({ color, className }: { color: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-block size-2.5 shrink-0 rounded-full', className)}
      style={{ backgroundColor: color }}
    />
  )
}
