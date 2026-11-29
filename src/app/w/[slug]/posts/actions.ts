'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { logActivity } from '@/lib/activity'
import { fail, ok, type ActionResult } from '@/lib/actions/result'
import { runWorkspaceAction } from '@/lib/actions/run'
import { getAi, AiError, REWRITE_STYLES, type RewriteStyle } from '@/lib/ai'
import { assertCan } from '@/lib/auth/dal'
import type { WorkspaceContext } from '@/lib/auth/dal'
import { features } from '@/lib/env'
import { CHANNELS } from '@/lib/posts/channels'
import { runPublishWorker } from '@/lib/publishing/worker'
import { limiters } from '@/lib/rate-limit'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import type { PostChannel } from '@/lib/supabase/types'
import { validateUpload } from '@/lib/uploads'
import { briefSchema, commentSchema, postSchema } from '@/lib/validation'

const uuid = z.string().uuid()

function refresh(slug: string) {
  revalidatePath(`/w/${slug}`, 'layout')
}

async function brandInWorkspace(ctx: WorkspaceContext, brandId: string) {
  const supabase = await createClient()
  const { data } = await supabase
    .from('brands')
    .select('id, name, voice, is_archived')
    .eq('id', brandId)
    .eq('workspace_id', ctx.workspace.id)
    .maybeSingle()
  return data
}

/** Media paths must live under this workspace and brand: never trust paths from the client. */
function assertOwnMedia(ctx: WorkspaceContext, brandId: string, paths: string[]) {
  const prefix = `${ctx.workspace.id}/${brandId}/`
  if (paths.some((p) => !p.startsWith(prefix) || p.includes('..')))
    throw new z.ZodError([
      { code: 'custom', path: ['mediaPaths'], message: 'Invalid media file.', input: paths },
    ])
}

export async function savePost(
  slug: string,
  postId: string | null,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  return runWorkspaceAction(slug, 'posts.save', async (ctx) => {
    const values = postSchema.parse(input)
    const brand = await brandInWorkspace(ctx, values.brandId)
    if (!brand || brand.is_archived) return fail('not_found', 'Choose an active client.')
    assertOwnMedia(ctx, values.brandId, values.mediaPaths)
    const supabase = await createClient()
    const columns = {
      title: values.title,
      caption: values.caption,
      channels: values.channels,
      scheduled_at: values.scheduledAt,
      media_paths: values.mediaPaths,
    }
    if (postId) {
      const { data, error } = await supabase
        .from('posts')
        .update(columns)
        .eq('id', uuid.parse(postId))
        .eq('workspace_id', ctx.workspace.id)
        .select('id')
        .maybeSingle()
      if (error) throw error
      if (!data) return fail('not_found', 'Post not found.')
      refresh(slug)
      return ok({ id: data.id })
    }
    const { data, error } = await supabase
      .from('posts')
      .insert({
        ...columns,
        workspace_id: ctx.workspace.id,
        brand_id: brand.id,
        created_by: ctx.user.id,
      })
      .select('id')
      .single()
    if (error) throw error
    refresh(slug)
    return ok({ id: data.id })
  })
}

/** Calendar drag-and-drop. Rescheduling keeps an existing approval (content is unchanged). */
export async function reschedulePost(slug: string, postId: string, scheduledAt: string) {
  return runWorkspaceAction(slug, 'posts.reschedule', async (ctx) => {
    const when = z.string().datetime({ offset: true }).parse(scheduledAt)
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('posts')
      .update({ scheduled_at: when })
      .eq('id', uuid.parse(postId))
      .eq('workspace_id', ctx.workspace.id)
      .select('id')
      .maybeSingle()
    if (error) throw error
    if (!data) return fail('not_found', 'Post not found.')
    refresh(slug)
    return ok()
  })
}

type Transition = 'submit' | 'approve_internal' | 'reject_internal' | 'withdraw'

export async function transitionPost(
  slug: string,
  postId: string,
  transition: Transition,
  note = '',
) {
  return runWorkspaceAction(slug, `posts.${transition}`, async (ctx) => {
    const id = uuid.parse(postId)
    const comment = z.string().trim().max(2000).parse(note)
    const supabase = await createClient()
    if (transition === 'approve_internal' || transition === 'reject_internal') {
      assertCan(ctx, 'posts.review_internal')
      const { error } = await supabase.rpc('review_post_internal', {
        p_post: id,
        p_approve: transition === 'approve_internal',
        p_note: comment,
      })
      if (error) throw error
    } else {
      const { error } = await supabase.rpc(
        transition === 'submit' ? 'submit_post' : 'withdraw_post',
        { p_post: id },
      )
      if (error) throw error
    }
    refresh(slug)
    return ok()
  })
}

export async function markPublished(slug: string, postId: string, url: string) {
  return runWorkspaceAction(slug, 'posts.mark_published', async () => {
    const link = z.union([z.string().trim().url().max(500), z.literal('')]).parse(url)
    const supabase = await createClient()
    const { error } = await supabase.rpc('mark_post_published', {
      p_post: uuid.parse(postId),
      p_url: link || undefined,
    })
    if (error) throw error
    refresh(slug)
    return ok()
  })
}

/** Queues the approved post for its brand's webhook and runs one worker pass immediately. */
type PublishOutcome = { status: 'sent' | 'retrying'; error: string | null }

export async function publishNow(
  slug: string,
  postId: string,
): Promise<ActionResult<PublishOutcome>> {
  return runWorkspaceAction(
    slug,
    'posts.publish_now',
    async (ctx): Promise<ActionResult<PublishOutcome>> => {
      if (!features.publishing)
        return fail(
          'not_configured',
          'Publishing is not configured on this server (CONNECTIONS_ENCRYPTION_KEY).',
        )
      const supabase = await createClient()
      const { data: jobId, error } = await supabase.rpc('enqueue_publish_now', {
        p_post: uuid.parse(postId),
      })
      if (error) throw error
      await runPublishWorker(createAdminClient(), { enqueueDue: false })
      const { data: job } = await supabase
        .from('publish_jobs')
        .select('status, last_error')
        .eq('id', jobId)
        .eq('workspace_id', ctx.workspace.id)
        .single()
      refresh(slug)
      if (job?.status === 'succeeded') return ok({ status: 'sent', error: null })
      if (job?.status === 'dead') return fail('conflict', job.last_error ?? 'Delivery failed.')
      return ok({ status: 'retrying', error: job?.last_error ?? null })
    },
  )
}

export async function deletePost(slug: string, postId: string) {
  return runWorkspaceAction(slug, 'posts.delete', async (ctx) => {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('posts')
      .delete()
      .eq('id', uuid.parse(postId))
      .eq('workspace_id', ctx.workspace.id)
      .select('media_paths')
      .maybeSingle()
    if (error) throw error
    if (!data) return fail('forbidden', 'Only the author or an admin can delete this post.')
    if (data.media_paths.length > 0) {
      const { error: storageError } = await supabase.storage
        .from('post-media')
        .remove(data.media_paths)
      if (storageError) console.error('[posts.delete] media cleanup failed', storageError.message)
    }
    refresh(slug)
    return ok()
  })
}

export async function addComment(slug: string, postId: string, input: unknown) {
  return runWorkspaceAction(slug, 'comments.add', async (ctx) => {
    const values = commentSchema.parse(input)
    const supabase = await createClient()
    const { error } = await supabase.from('post_comments').insert({
      workspace_id: ctx.workspace.id,
      post_id: uuid.parse(postId),
      author_id: ctx.user.id,
      author_name: ctx.user.fullName || ctx.user.email,
      is_internal: values.isInternal,
      body: values.body,
    })
    if (error) throw error
    revalidatePath(`/w/${slug}/posts/${postId}`)
    return ok()
  })
}

export async function uploadMedia(slug: string, formData: FormData) {
  return runWorkspaceAction(slug, 'media.upload', async (ctx) => {
    if (!limiters.upload.check(`upload:${ctx.user.id}`).allowed)
      return fail('rate_limited', 'Too many uploads. Wait a minute and try again.')
    const brandId = uuid.parse(formData.get('brandId'))
    const file = formData.get('file')
    if (!(file instanceof File)) return fail('validation', 'Choose an image to upload.')
    if (!(await brandInWorkspace(ctx, brandId))) return fail('not_found', 'Client not found.')
    const bytes = new Uint8Array(await file.arrayBuffer())
    const check = validateUpload(bytes)
    if (!check.ok) return fail('validation', check.error)
    const path = `${ctx.workspace.id}/${brandId}/${randomUUID()}.${check.extension}`
    const supabase = await createClient()
    const { error } = await supabase.storage
      .from('post-media')
      .upload(path, bytes, { contentType: check.mime, upsert: false })
    if (error) throw error
    const { data: signed } = await supabase.storage.from('post-media').createSignedUrl(path, 3600)
    return ok({ path, url: signed?.signedUrl ?? '' })
  })
}

async function consumeAi(ctx: WorkspaceContext): Promise<ReturnType<typeof fail> | null> {
  if (!limiters.ai.check(`ai:${ctx.user.id}`).allowed)
    return fail('rate_limited', 'Too many AI requests. Try again in a minute.')
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('consume_ai_generation', { ws: ctx.workspace.id })
  if (error) throw error
  const usage = data?.[0]
  if (!usage?.allowed)
    return fail(
      'upgrade_required',
      `You’ve used all ${usage?.cap ?? 0} AI generations this month on your plan.`,
    )
  return null
}

function tightestLimit(channels: PostChannel[]): number {
  return Math.min(5000, ...channels.map((c) => CHANNELS[c].maxLength))
}

export async function generateDrafts(slug: string, input: unknown) {
  return runWorkspaceAction(slug, 'ai.drafts', async (ctx) => {
    const values = briefSchema.parse(input)
    const brand = await brandInWorkspace(ctx, values.brandId)
    if (!brand || brand.is_archived) return fail('not_found', 'Choose an active client.')
    const blocked = await consumeAi(ctx)
    if (blocked) return blocked

    const ai = getAi()
    let drafts
    try {
      drafts = await ai.draftFromBrief({
        brief: values.brief,
        brandName: brand.name,
        voice: brand.voice,
        channels: values.channels,
        count: values.count,
        maxCaptionLength: tightestLimit(values.channels),
      })
    } catch (err) {
      if (err instanceof AiError) {
        console.error('[ai.drafts]', err.message)
        return fail('unknown', err.userMessage)
      }
      throw err
    }

    const [y, m, d] = values.startDate.split('-').map(Number) as [number, number, number]
    const rows = drafts.map((draft) => ({
      workspace_id: ctx.workspace.id,
      brand_id: brand.id,
      created_by: ctx.user.id,
      title: draft.title,
      caption: draft.caption,
      channels: values.channels,
      ai_generated: true,
      // Local wall-clock time in the planner's zone → UTC.
      scheduled_at: new Date(
        Date.UTC(y, m - 1, d + draft.dayOffset, draft.hour) - values.tzOffsetMinutes * 60_000,
      ).toISOString(),
    }))
    const supabase = await createClient()
    const { error } = await supabase.from('posts').insert(rows)
    if (error) throw error
    await logActivity({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: 'ai.drafted',
      brandId: brand.id,
      metadata: { count: rows.length, mode: ai.mode },
    })
    refresh(slug)
    return ok({ count: rows.length, mode: ai.mode })
  })
}

export async function rewriteCaption(slug: string, input: unknown) {
  return runWorkspaceAction(slug, 'ai.rewrite', async (ctx) => {
    const values = z
      .object({
        brandId: z.string().uuid(),
        caption: z.string().trim().min(1, 'Write a caption first').max(5000),
        style: z.enum(Object.keys(REWRITE_STYLES) as [RewriteStyle, ...RewriteStyle[]]),
        channels: z.array(z.enum(['instagram', 'facebook', 'linkedin', 'tiktok', 'x'])).max(5),
      })
      .parse(input)
    const brand = await brandInWorkspace(ctx, values.brandId)
    if (!brand) return fail('not_found', 'Client not found.')
    const blocked = await consumeAi(ctx)
    if (blocked) return blocked
    const ai = getAi()
    try {
      const caption = await ai.rewriteCaption({
        caption: values.caption,
        style: values.style,
        voice: brand.voice,
        maxCaptionLength: tightestLimit(values.channels.length ? values.channels : ['facebook']),
      })
      return ok({ caption, mode: ai.mode })
    } catch (err) {
      if (err instanceof AiError) {
        console.error('[ai.rewrite]', err.message)
        return fail('unknown', err.userMessage)
      }
      throw err
    }
  })
}
