import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { decryptSecret, requireEncryptionKey } from '@/lib/crypto'
import type { Database } from '@/lib/supabase/database.types'
import type { PublishJob } from '@/lib/supabase/types'
import { allowPrivateWebhooks, assertSafeWebhookUrl, UnsafeUrlError } from './url-guard'
import { deliverWebhook, type DeliveryOutcome, type PublishPayload } from './webhook'

type Admin = SupabaseClient<Database>

const MEDIA_URL_TTL_SECONDS = 24 * 60 * 60
const BATCH_SIZE = 10

export interface WorkerSummary {
  enqueued: number
  processed: number
  succeeded: number
  retrying: number
  dead: number
}

/**
 * One pass of the publishing queue: enqueue approved posts whose time has come, claim due jobs
 * (row-locked, so concurrent workers never double-send), deliver, and record the outcome.
 * Runs from the cron route and from "Publish now". Requires the service-role client.
 */
export async function runPublishWorker(
  db: Admin,
  opts: { fetchImpl?: typeof fetch; enqueueDue?: boolean } = {},
): Promise<WorkerSummary> {
  const summary: WorkerSummary = { enqueued: 0, processed: 0, succeeded: 0, retrying: 0, dead: 0 }
  if (opts.enqueueDue !== false) {
    const { data, error } = await db.rpc('enqueue_due_publish_jobs')
    if (error) throw error
    summary.enqueued = data ?? 0
  }

  const { data: jobs, error } = await db.rpc('claim_publish_jobs', { p_limit: BATCH_SIZE })
  if (error) throw error
  for (const job of jobs ?? []) {
    const result = await processJob(db, job, opts.fetchImpl)
    const { data: outcome, error: completeError } = await db.rpc('complete_publish_job', {
      p_job: job.id,
      p_ok: result.ok,
      p_status: result.status ?? undefined,
      p_error: result.ok ? undefined : result.error,
      p_final: result.ok ? false : !result.retryable,
    })
    if (completeError) throw completeError
    summary.processed++
    if (outcome === 'succeeded') summary.succeeded++
    else if (outcome === 'failed') summary.retrying++
    else if (outcome === 'dead') summary.dead++
  }
  return summary
}

async function processJob(
  db: Admin,
  job: PublishJob,
  fetchImpl?: typeof fetch,
): Promise<DeliveryOutcome> {
  const [{ data: post }, { data: connection }] = await Promise.all([
    db.from('posts').select('*, brands(id, name)').eq('id', job.post_id).single(),
    db.from('publish_connections').select('*').eq('id', job.connection_id).single(),
  ])
  if (!post || !connection)
    return { ok: false, status: null, retryable: false, error: 'Post or destination was deleted.' }
  if (post.status !== 'approved' || post.revision !== job.revision)
    return {
      ok: false,
      status: null,
      retryable: false,
      error: 'The post was edited or withdrawn before delivery, so this version was not sent.',
    }
  if (!connection.is_active)
    return { ok: false, status: null, retryable: false, error: 'The destination is paused.' }

  let url: URL
  try {
    url = await assertSafeWebhookUrl(connection.url, { allowPrivate: allowPrivateWebhooks() })
  } catch (err) {
    if (err instanceof UnsafeUrlError)
      return { ok: false, status: null, retryable: false, error: err.message }
    throw err
  }

  const secret = decryptSecret(connection.secret_ciphertext, requireEncryptionKey())
  const media = await signMedia(db, post.media_paths)
  const payload: PublishPayload = {
    event: 'post.publish',
    delivery_id: job.id,
    attempt: job.attempts,
    post: {
      id: post.id,
      revision: post.revision,
      title: post.title,
      caption: post.caption,
      channels: post.channels,
      scheduled_at: post.scheduled_at,
      media,
      approved_by: post.approved_by,
      approved_at: post.approved_at,
    },
    brand: { id: post.brands?.id ?? post.brand_id, name: post.brands?.name ?? '' },
  }
  return deliverWebhook(url, secret, payload, fetchImpl)
}

async function signMedia(db: Admin, paths: string[]): Promise<PublishPayload['post']['media']> {
  if (paths.length === 0) return []
  const { data, error } = await db.storage
    .from('post-media')
    .createSignedUrls(paths, MEDIA_URL_TTL_SECONDS)
  if (error) throw error
  const expiresAt = new Date(Date.now() + MEDIA_URL_TTL_SECONDS * 1000).toISOString()
  return data.flatMap((d) => (d.signedUrl ? [{ url: d.signedUrl, expires_at: expiresAt }] : []))
}
