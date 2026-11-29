import type { PostChannel } from '@/lib/supabase/types'

export interface ChannelMeta {
  label: string
  /** Caption length limit we validate against (characters). */
  maxLength: number
  /** Optional hashtag limit enforced by the network. */
  maxHashtags?: number
  /** Short monogram for previews and chips (no third-party logos). */
  short: string
}

/** Limits from each network's public documentation as of late 2026. Re-check before launch. */
export const CHANNELS: Record<PostChannel, ChannelMeta> = {
  instagram: { label: 'Instagram', maxLength: 2200, maxHashtags: 30, short: 'IG' },
  facebook: { label: 'Facebook', maxLength: 5000, short: 'FB' },
  linkedin: { label: 'LinkedIn', maxLength: 3000, short: 'in' },
  tiktok: { label: 'TikTok', maxLength: 2200, short: 'TT' },
  x: { label: 'X', maxLength: 280, short: 'X' },
}

export const CHANNEL_ORDER: readonly PostChannel[] = [
  'instagram',
  'facebook',
  'linkedin',
  'tiktok',
  'x',
]

export function isChannel(value: string): value is PostChannel {
  return (CHANNEL_ORDER as readonly string[]).includes(value)
}

export interface CaptionIssue {
  channel: PostChannel
  message: string
}

const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' })

/** Counts characters the way people see them (an emoji is 1), not UTF-16 code units. */
export function visibleLength(text: string): number {
  let n = 0
  for (const _ of segmenter.segment(text)) n++
  return n
}

export function countHashtags(text: string): number {
  return (text.match(/(^|\s)#[\p{L}\p{N}_]+/gu) ?? []).length
}

/** Per-channel problems with a caption. An empty array means it fits everywhere. */
export function checkCaption(caption: string, channels: readonly PostChannel[]): CaptionIssue[] {
  const length = visibleLength(caption)
  const hashtags = countHashtags(caption)
  return channels.flatMap((channel) => {
    const meta = CHANNELS[channel]
    const issues: CaptionIssue[] = []
    if (length > meta.maxLength) {
      const over = (length - meta.maxLength).toLocaleString('en-US')
      issues.push({
        channel,
        message: `${meta.label} allows ${meta.maxLength.toLocaleString('en-US')} characters (${over} over).`,
      })
    }
    if (meta.maxHashtags !== undefined && hashtags > meta.maxHashtags)
      issues.push({ channel, message: `${meta.label} allows up to ${meta.maxHashtags} hashtags.` })
    return issues
  })
}
