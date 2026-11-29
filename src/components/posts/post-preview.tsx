'use client'

import { Bookmark, Heart, MessageCircle, Repeat2, Send, Share2, ThumbsUp } from 'lucide-react'
import { LocalTime } from '@/components/ui/local-time'
import { initials } from '@/lib/shared'
import { CHANNELS } from '@/lib/posts/channels'
import type { PostChannel } from '@/lib/supabase/types'
import { cn } from '@/lib/utils'

export interface PreviewProps {
  channel: PostChannel
  brandName: string
  brandColor: string
  caption: string
  mediaUrls: string[]
  scheduledAt?: string | null
}

/**
 * Approximate, logo-free renderings of how each network lays out a post, so clients review
 * something close to reality. Truncation points mirror each network's "see more" behaviour.
 */
export function PostPreview(props: PreviewProps) {
  const Layout = LAYOUTS[props.channel]
  return (
    <figure
      aria-label={`${CHANNELS[props.channel].label} preview`}
      className="border-border bg-surface overflow-hidden rounded-xl border text-[13.5px] text-zinc-900 shadow-sm dark:text-zinc-100"
    >
      <Layout {...props} />
    </figure>
  )
}

function Avatar({ name, color, size = 'size-9' }: { name: string; color: string; size?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white',
        size,
      )}
      style={{ backgroundColor: color }}
    >
      {initials(name)}
    </span>
  )
}

function Media({ urls, aspect, color }: { urls: string[]; aspect: string; color: string }) {
  if (urls.length === 0)
    return (
      <div
        className="flex aspect-[16/9] items-center justify-center text-[12px] font-medium text-white/85"
        style={{ background: `linear-gradient(135deg, ${color}, ${color}99)` }}
      >
        No image attached
      </div>
    )
  return (
    <div className={cn('relative bg-zinc-100 dark:bg-zinc-800', aspect)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- signed, short-lived storage URLs */}
      <img src={urls[0]} alt="" className="absolute inset-0 size-full object-cover" />
      {urls.length > 1 && (
        <span className="absolute top-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white">
          1/{urls.length}
        </span>
      )}
    </div>
  )
}

function Caption({ text, clampAt, name }: { text: string; clampAt: number; name?: string }) {
  const isLong = text.length > clampAt
  const shown = isLong ? `${text.slice(0, clampAt).trimEnd()}…` : text
  return (
    <p className="leading-relaxed break-words whitespace-pre-wrap">
      {name && <span className="mr-1 font-semibold">{name}</span>}
      {highlight(shown)}
      {isLong && <span className="text-muted-foreground"> more</span>}
    </p>
  )
}

/** Renders hashtags and @mentions in link colour, like the networks do. */
function highlight(text: string) {
  return text.split(/((?:^|\s)[#@][\p{L}\p{N}_]+)/u).map((part, i) =>
    /^\s?[#@]/.test(part) ? (
      <span key={i} className="text-sky-700 dark:text-sky-400">
        {part}
      </span>
    ) : (
      part
    ),
  )
}

const handle = (name: string) =>
  name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')

function Instagram({ brandName, brandColor, caption, mediaUrls }: PreviewProps) {
  return (
    <>
      <div className="flex items-center gap-2.5 px-3 py-2.5">
        <Avatar name={brandName} color={brandColor} size="size-8" />
        <span className="font-semibold">{handle(brandName)}</span>
      </div>
      <Media urls={mediaUrls} aspect="aspect-[4/5]" color={brandColor} />
      <div className="flex items-center gap-3.5 px-3 pt-2.5 [&_svg]:size-[22px]">
        <Heart /> <MessageCircle /> <Send /> <Bookmark className="ml-auto" />
      </div>
      <div className="px-3 pt-2 pb-3">
        <Caption text={caption} clampAt={125} name={handle(brandName)} />
      </div>
    </>
  )
}

function Facebook({ brandName, brandColor, caption, mediaUrls, scheduledAt }: PreviewProps) {
  return (
    <>
      <Header
        name={brandName}
        color={brandColor}
        sub={scheduledAt ? <LocalTime iso={scheduledAt} /> : 'Just now'}
      />
      <div className="px-3 pb-2.5">
        <Caption text={caption} clampAt={480} />
      </div>
      {mediaUrls.length > 0 && (
        <Media urls={mediaUrls} aspect="aspect-[1.91/1]" color={brandColor} />
      )}
      <Actions
        items={[
          [ThumbsUp, 'Like'],
          [MessageCircle, 'Comment'],
          [Share2, 'Share'],
        ]}
      />
    </>
  )
}

function LinkedIn({ brandName, brandColor, caption, mediaUrls }: PreviewProps) {
  return (
    <>
      <Header name={brandName} color={brandColor} sub="Company · Promoted to followers" />
      <div className="px-3 pb-2.5">
        <Caption text={caption} clampAt={210} />
      </div>
      {mediaUrls.length > 0 && (
        <Media urls={mediaUrls} aspect="aspect-[1.91/1]" color={brandColor} />
      )}
      <Actions
        items={[
          [ThumbsUp, 'Like'],
          [MessageCircle, 'Comment'],
          [Repeat2, 'Repost'],
          [Send, 'Send'],
        ]}
      />
    </>
  )
}

function TikTok({ brandName, brandColor, caption, mediaUrls }: PreviewProps) {
  return (
    <div className="relative">
      <Media urls={mediaUrls} aspect="aspect-[9/16] max-h-[460px] w-full" color={brandColor} />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-3 pt-10 text-white">
        <p className="mb-1 font-semibold">@{handle(brandName)}</p>
        <Caption text={caption} clampAt={90} />
      </div>
    </div>
  )
}

function X({ brandName, brandColor, caption, mediaUrls }: PreviewProps) {
  return (
    <div className="flex gap-2.5 p-3">
      <Avatar name={brandName} color={brandColor} />
      <div className="min-w-0 flex-1 space-y-2">
        <p>
          <span className="font-semibold">{brandName}</span>{' '}
          <span className="text-muted-foreground">@{handle(brandName)}</span>
        </p>
        <Caption text={caption} clampAt={280} />
        {mediaUrls.length > 0 && (
          <div className="overflow-hidden rounded-xl">
            <Media urls={mediaUrls} aspect="aspect-video" color={brandColor} />
          </div>
        )}
      </div>
    </div>
  )
}

function Header({ name, color, sub }: { name: string; color: string; sub: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 px-3 py-3">
      <Avatar name={name} color={color} size="size-10" />
      <span className="min-w-0">
        <span className="block truncate font-semibold">{name}</span>
        <span className="text-muted-foreground block text-[12px]">{sub}</span>
      </span>
    </div>
  )
}

type IconType = typeof ThumbsUp

function Actions({ items }: { items: Array<[IconType, string]> }) {
  return (
    <div className="border-border text-muted-foreground flex justify-around border-t px-2 py-1.5 text-[12.5px] font-medium">
      {items.map(([Icon, label]) => (
        <span key={label} className="flex items-center gap-1.5 px-2 py-1.5 [&_svg]:size-4">
          <Icon /> {label}
        </span>
      ))}
    </div>
  )
}

const LAYOUTS: Record<PostChannel, (p: PreviewProps) => React.JSX.Element> = {
  instagram: Instagram,
  facebook: Facebook,
  linkedin: LinkedIn,
  tiktok: TikTok,
  x: X,
}
