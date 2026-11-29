import { z } from 'zod'
import { CHANNEL_ORDER } from '@/lib/posts/channels'
import { MAX_DRAFTS_PER_BRIEF } from '@/lib/ai/types'
import type { PostChannel } from '@/lib/supabase/types'

const email = z.string().trim().toLowerCase().email('Enter a valid email address').max(254)
const password = z
  .string()
  .min(10, 'Use at least 10 characters')
  .max(72, 'Use 72 characters or fewer')
const hexColor = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour like #3156F5')
const channel = z.enum(CHANNEL_ORDER as [PostChannel, ...PostChannel[]])

export const signUpSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your name').max(120),
  email,
  password,
})
export const signInSchema = z.object({ email, password: z.string().min(1, 'Enter your password') })
export const forgotPasswordSchema = z.object({ email })
export const resetPasswordSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: 'Passwords do not match', path: ['confirm'] })

const RESERVED_SLUGS = new Set(['demo', 'admin', 'api', 'app', 'new', 'settings', 'www', 'review'])
export const workspaceSchema = z.object({
  name: z.string().trim().min(2, 'Use at least 2 characters').max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$/, '3–48 lowercase letters, numbers or dashes')
    .refine((s) => !RESERVED_SLUGS.has(s), 'That URL is reserved'),
})

export const inviteSchema = z.object({ email, role: z.enum(['admin', 'member']) })

export const brandSchema = z.object({
  name: z.string().trim().min(1, 'Enter the client’s name').max(120),
  color: hexColor,
  voice: z.string().trim().max(1000, 'Keep it under 1,000 characters').default(''),
  defaultChannels: z.array(channel).min(1, 'Pick at least one channel').max(5),
  requireInternalApproval: z.boolean().default(false),
})
export type BrandValues = z.input<typeof brandSchema>

/** Post content as edited in the composer. Times arrive as ISO strings from the browser. */
export const postSchema = z.object({
  brandId: z.string().uuid('Choose a client'),
  title: z.string().trim().min(1, 'Give the post a working title').max(140),
  caption: z.string().max(5000, 'Captions are limited to 5,000 characters').default(''),
  channels: z.array(channel).max(5).default([]),
  scheduledAt: z
    .string()
    .datetime({ offset: true, message: 'Pick a valid date and time' })
    .nullable()
    .default(null),
  mediaPaths: z.array(z.string().max(300)).max(10).default([]),
})
export type PostInput = z.input<typeof postSchema>

export const commentSchema = z.object({
  body: z.string().trim().min(1, 'Write a comment').max(2000),
  isInternal: z.boolean().default(false),
})

export const reviewLinkSchema = z.object({
  label: z.string().trim().min(1, 'Who is this link for?').max(80),
  days: z.coerce.number().int().min(1).max(365).default(30),
})

export const portalDecisionSchema = z.object({
  postId: z.string().uuid(),
  revision: z.number().int().min(1),
  approve: z.boolean(),
  name: z.string().trim().min(1, 'Enter your name').max(120),
  comment: z.string().trim().max(2000).default(''),
})

export const portalCommentSchema = z.object({
  postId: z.string().uuid(),
  name: z.string().trim().min(1, 'Enter your name').max(120),
  body: z.string().trim().min(1, 'Write a comment').max(2000),
})

export const connectionSchema = z.object({
  url: z.string().trim().url('Enter a full URL').max(500),
})

export const briefSchema = z.object({
  brandId: z.string().uuid('Choose a client'),
  brief: z.string().trim().min(20, 'Add a little more detail (20+ characters)').max(2000),
  count: z.coerce.number().int().min(1).max(MAX_DRAFTS_PER_BRIEF),
  channels: z.array(channel).min(1, 'Pick at least one channel').max(5),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a start date'),
  /** Minutes east of UTC from the browser, so "9am" means 9am for the planner. */
  tzOffsetMinutes: z.coerce.number().int().min(-840).max(840).default(0),
})

export const portalBrandingSchema = z.object({
  portalName: z.string().trim().max(80).default(''),
  portalAccent: z.union([hexColor, z.literal('')]).default(''),
})

/** Turns a workspace name into a URL-safe slug suggestion. */
export function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '')
  return slug.length >= 3 ? slug : `${slug || 'agency'}-hq`
}
