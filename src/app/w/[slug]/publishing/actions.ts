'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { logActivity } from '@/lib/activity'
import { fail, ok } from '@/lib/actions/result'
import { runWorkspaceAction } from '@/lib/actions/run'
import { assertCan, type WorkspaceContext } from '@/lib/auth/dal'
import {
  decryptSecret,
  encryptSecret,
  generateSigningSecret,
  requireEncryptionKey,
} from '@/lib/crypto'
import { features } from '@/lib/env'
import {
  allowPrivateWebhooks,
  assertSafeWebhookUrl,
  UnsafeUrlError,
} from '@/lib/publishing/url-guard'
import { deliverWebhook, type PublishPayload } from '@/lib/publishing/webhook'
import { runPublishWorker } from '@/lib/publishing/worker'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { connectionSchema } from '@/lib/validation'

const uuid = z.string().uuid()

function notConfigured() {
  return fail(
    'not_configured',
    'Publishing is not configured on this server. Set CONNECTIONS_ENCRYPTION_KEY (see .env.example).',
  )
}

async function checkUrl(raw: string) {
  try {
    return { url: await assertSafeWebhookUrl(raw, { allowPrivate: allowPrivateWebhooks() }) }
  } catch (err) {
    if (err instanceof UnsafeUrlError) return { error: err.message }
    throw err
  }
}

async function ownConnection(ctx: WorkspaceContext, connectionId: string) {
  const supabase = await createClient()
  const { data } = await supabase
    .from('publish_connections')
    .select('id, brand_id, url, is_active')
    .eq('id', uuid.parse(connectionId))
    .eq('workspace_id', ctx.workspace.id)
    .maybeSingle()
  return data
}

/** Creates or updates a brand's webhook. Returns the signing secret only when a new one is made. */
export async function saveConnection(slug: string, brandId: string, input: unknown) {
  return runWorkspaceAction(slug, 'publishing.save', async (ctx) => {
    assertCan(ctx, 'publishing.manage')
    if (!features.publishing) return notConfigured()
    const { url: raw } = connectionSchema.parse(input)
    const checked = await checkUrl(raw)
    if ('error' in checked) return fail('validation', checked.error!, { url: checked.error! })
    const supabase = await createClient()
    const { data: existing } = await supabase
      .from('publish_connections')
      .select('id')
      .eq('brand_id', uuid.parse(brandId))
      .eq('workspace_id', ctx.workspace.id)
      .maybeSingle()
    if (existing) {
      const { error } = await supabase
        .from('publish_connections')
        .update({ url: checked.url.toString() })
        .eq('id', existing.id)
      if (error) throw error
      revalidatePath(`/w/${slug}/publishing`)
      return ok({ secret: null as string | null })
    }
    const secret = generateSigningSecret()
    const { error } = await supabase.from('publish_connections').insert({
      workspace_id: ctx.workspace.id,
      brand_id: brandId,
      url: checked.url.toString(),
      secret_ciphertext: encryptSecret(secret, requireEncryptionKey()),
      created_by: ctx.user.id,
    })
    if (error) throw error
    await logActivity({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: 'publishing.connected',
      brandId,
    })
    revalidatePath(`/w/${slug}`, 'layout')
    return ok({ secret: secret as string | null })
  })
}

export async function rotateSecret(slug: string, connectionId: string) {
  return runWorkspaceAction(slug, 'publishing.rotate', async (ctx) => {
    assertCan(ctx, 'publishing.manage')
    if (!features.publishing) return notConfigured()
    if (!(await ownConnection(ctx, connectionId)))
      return fail('not_found', 'Destination not found.')
    const secret = generateSigningSecret()
    const supabase = await createClient()
    const { error } = await supabase
      .from('publish_connections')
      .update({ secret_ciphertext: encryptSecret(secret, requireEncryptionKey()) })
      .eq('id', connectionId)
    if (error) throw error
    return ok({ secret })
  })
}

export async function setConnectionActive(slug: string, connectionId: string, isActive: boolean) {
  return runWorkspaceAction(slug, 'publishing.toggle', async (ctx) => {
    assertCan(ctx, 'publishing.manage')
    const supabase = await createClient()
    const { error } = await supabase
      .from('publish_connections')
      .update({ is_active: isActive })
      .eq('id', uuid.parse(connectionId))
      .eq('workspace_id', ctx.workspace.id)
    if (error) throw error
    revalidatePath(`/w/${slug}`, 'layout')
    return ok()
  })
}

export async function deleteConnection(slug: string, connectionId: string) {
  return runWorkspaceAction(slug, 'publishing.delete', async (ctx) => {
    assertCan(ctx, 'publishing.manage')
    const supabase = await createClient()
    const { error } = await supabase
      .from('publish_connections')
      .delete()
      .eq('id', uuid.parse(connectionId))
      .eq('workspace_id', ctx.workspace.id)
    if (error) throw error
    revalidatePath(`/w/${slug}`, 'layout')
    return ok()
  })
}

/** Sends a signed `ping` so the user can check their receiver before real posts go out. */
export async function sendTestEvent(slug: string, connectionId: string) {
  return runWorkspaceAction(slug, 'publishing.test', async (ctx) => {
    assertCan(ctx, 'publishing.manage')
    if (!features.publishing) return notConfigured()
    const connection = await ownConnection(ctx, connectionId)
    if (!connection) return fail('not_found', 'Destination not found.')
    const checked = await checkUrl(connection.url)
    if ('error' in checked) return fail('validation', checked.error!)
    // The ciphertext isn't selectable by users; read it with the service role after the check above.
    const { data: row } = await createAdminClient()
      .from('publish_connections')
      .select('secret_ciphertext')
      .eq('id', connection.id)
      .single()
    if (!row) return fail('not_found', 'Destination not found.')
    const payload = {
      event: 'ping',
      delivery_id: `test_${randomUUID()}`,
      attempt: 1,
      post: {
        id: 'test',
        revision: 0,
        title: 'Test event',
        caption: 'This is a test delivery from PostPilot.',
        channels: [],
        scheduled_at: null,
        media: [],
        approved_by: null,
        approved_at: null,
      },
      brand: { id: connection.brand_id, name: 'Test' },
    } as unknown as PublishPayload
    const outcome = await deliverWebhook(
      checked.url,
      decryptSecret(row.secret_ciphertext, requireEncryptionKey()),
      payload,
    )
    return outcome.ok ? ok({ status: outcome.status }) : fail('conflict', outcome.error)
  })
}

export async function retryJob(slug: string, jobId: string) {
  return runWorkspaceAction(slug, 'publishing.retry', async () => {
    if (!features.publishing) return notConfigured()
    const supabase = await createClient()
    const { error } = await supabase.rpc('retry_publish_job', { p_job: uuid.parse(jobId) })
    if (error) throw error
    await runPublishWorker(createAdminClient(), { enqueueDue: false })
    const { data: job } = await supabase
      .from('publish_jobs')
      .select('status, last_error')
      .eq('id', jobId)
      .single()
    revalidatePath(`/w/${slug}`, 'layout')
    if (job?.status === 'succeeded') return ok({ delivered: true })
    return fail('conflict', job?.last_error ?? 'Delivery failed again.')
  })
}
