import { z } from 'zod'
import type { PostChannel } from '@/lib/supabase/types'

export const MAX_DRAFTS_PER_BRIEF = 10

/** Structured output from "brief → drafts". Constraints are re-checked by normaliseDrafts. */
export const draftPlanSchema = z.object({
  posts: z
    .array(
      z.object({
        title: z.string().describe('Internal working title, under 80 characters'),
        caption: z.string().describe('The post caption, ready for client review'),
        dayOffset: z.number().int().describe('Days after the start date, 0 to 13'),
        hour: z.number().int().describe('Local hour to post, 7 to 20'),
      }),
    )
    .describe('One entry per requested post, spread across the period'),
})
export type DraftPlan = z.infer<typeof draftPlanSchema>
export type DraftPost = DraftPlan['posts'][number]

export interface BriefRequest {
  brief: string
  brandName: string
  voice: string
  channels: PostChannel[]
  count: number
  /** Shortest caption limit across the chosen channels. */
  maxCaptionLength: number
}

export const REWRITE_STYLES = {
  shorter: 'Make it noticeably shorter while keeping the key message.',
  friendlier: 'Make it warmer and more conversational.',
  professional: 'Make it more polished and professional.',
  cta: 'Add a clear, natural call to action at the end.',
} as const
export type RewriteStyle = keyof typeof REWRITE_STYLES

export interface RewriteRequest {
  caption: string
  style: RewriteStyle
  voice: string
  maxCaptionLength: number
}

export interface ContentAi {
  readonly mode: 'live' | 'demo'
  draftFromBrief: (request: BriefRequest) => Promise<DraftPost[]>
  rewriteCaption: (request: RewriteRequest) => Promise<string>
}

export class AiError extends Error {
  constructor(
    message: string,
    readonly userMessage: string,
  ) {
    super(message)
    this.name = 'AiError'
  }
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)))

/** Makes model output safe to insert: bounded counts, lengths and times, no empty captions. */
export function normaliseDrafts(
  posts: DraftPost[],
  request: Pick<BriefRequest, 'count' | 'maxCaptionLength'>,
): DraftPost[] {
  return posts
    .filter((p) => p.caption.trim().length > 0)
    .slice(0, Math.min(request.count, MAX_DRAFTS_PER_BRIEF))
    .map((p, i) => ({
      title: (p.title.trim() || `Draft ${i + 1}`).slice(0, 140),
      caption: p.caption.trim().slice(0, Math.min(request.maxCaptionLength, 5000)),
      dayOffset: clamp(p.dayOffset, 0, 13),
      hour: clamp(p.hour, 7, 20),
    }))
}
