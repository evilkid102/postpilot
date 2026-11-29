import type { MemberRole, PostStatus } from '@/lib/supabase/types'

export type Tone = 'neutral' | 'info' | 'warning' | 'success' | 'danger' | 'accent'

export const STATUS_META: Record<PostStatus, { label: string; tone: Tone; description: string }> =
  {
    draft: { label: 'Draft', tone: 'neutral', description: 'Being written by the team.' },
    internal_review: {
      label: 'Internal review',
      tone: 'accent',
      description: 'Waiting for an owner or admin to sign off before the client sees it.',
    },
    client_review: {
      label: 'With client',
      tone: 'info',
      description: 'Waiting for the client to approve or request changes.',
    },
    changes_requested: {
      label: 'Changes requested',
      tone: 'warning',
      description: 'Someone asked for edits. Update the post and resubmit.',
    },
    approved: { label: 'Approved', tone: 'success', description: 'Ready to publish.' },
    published: { label: 'Published', tone: 'neutral', description: 'Live on the network.' },
  }

export const STATUS_ORDER: readonly PostStatus[] = [
  'draft',
  'internal_review',
  'client_review',
  'changes_requested',
  'approved',
  'published',
]

export function isPostStatus(value: string): value is PostStatus {
  return (STATUS_ORDER as readonly string[]).includes(value)
}

export type PostAction =
  | 'edit'
  | 'submit'
  | 'approve_internal'
  | 'reject_internal'
  | 'withdraw'
  | 'mark_published'
  | 'publish_now'
  | 'delete'

interface ActionContext {
  role: MemberRole
  isAuthor: boolean
  hasPublishing: boolean
}

const WITHDRAWABLE: readonly PostStatus[] = [
  'internal_review',
  'client_review',
  'changes_requested',
  'approved',
]

/** Which buttons to show for a post. Mirrors the RPC rules; the database has the final say. */
export function availableActions(status: PostStatus, ctx: ActionContext): PostAction[] {
  const isManager = ctx.role === 'owner' || ctx.role === 'admin'
  const actions: PostAction[] = []
  if (status !== 'published') actions.push('edit')
  if (status === 'draft' || status === 'changes_requested') actions.push('submit')
  if (status === 'internal_review' && isManager) actions.push('approve_internal', 'reject_internal')
  if (WITHDRAWABLE.includes(status)) actions.push('withdraw')
  if (status === 'approved') {
    actions.push('mark_published')
    if (ctx.hasPublishing) actions.push('publish_now')
  }
  if (isManager || (ctx.isAuthor && status !== 'published')) actions.push('delete')
  return actions
}
