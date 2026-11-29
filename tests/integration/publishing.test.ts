// @vitest-environment node
import { createServer, type IncomingMessage, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'
import { encryptSecret, parseEncryptionKey } from '@/lib/crypto'
import { runPublishWorker } from '@/lib/publishing/worker'
import { verifySignature } from '@/lib/publishing/webhook'
import {
  admin,
  anon,
  createUser,
  createWorkspace,
  deleteUsers,
  hasDatabase,
  setPlan,
  type TestUser,
} from './helpers'

const KEY_HEX = 'b'.repeat(64)
const SECRET = 'whsec_integration'

interface Received {
  headers: IncomingMessage['headers']
  body: string
}

/**
 * End-to-end publishing: approved post → queue → signed HTTP delivery to a real local receiver →
 * post marked published. Covers retries with backoff, dead-lettering and idempotent delivery ids.
 */
describe.skipIf(!hasDatabase)('webhook publishing queue', () => {
  let user: TestUser
  let ws: { id: string }
  let brandId: string
  let server: Server
  let receiverUrl: string
  let received: Received[] = []
  let respondWith = 200

  beforeAll(async () => {
    process.env.CONNECTIONS_ENCRYPTION_KEY = KEY_HEX
    process.env.ALLOW_PRIVATE_WEBHOOKS = 'true'
    server = createServer((req, res) => {
      let body = ''
      req.on('data', (c) => (body += c))
      req.on('end', () => {
        received.push({ headers: req.headers, body })
        res.writeHead(respondWith).end()
      })
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    receiverUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/hook`

    user = await createUser('publisher')
    ws = await createWorkspace(user, 'Publish Co')
    await setPlan(ws.id, 'pro')
    const { data: b } = await user.client
      .from('brands')
      .insert({ workspace_id: ws.id, name: 'Hooked' })
      .select('id')
      .single()
    brandId = b!.id
    const { error } = await user.client.from('publish_connections').insert({
      workspace_id: ws.id,
      brand_id: brandId,
      url: receiverUrl,
      secret_ciphertext: encryptSecret(SECRET, parseEncryptionKey(KEY_HEX)!),
      created_by: user.id,
    })
    if (error) throw error
  })

  afterAll(async () => {
    server?.close()
    if (user) await deleteUsers([user])
  })

  beforeEach(() => {
    received = []
    respondWith = 200
  })

  async function approvedPost(scheduledAt: string | null) {
    const { data: p } = await user.client
      .from('posts')
      .insert({
        workspace_id: ws.id,
        brand_id: brandId,
        title: 'Ship it',
        caption: 'Hello world',
        channels: ['linkedin'],
        created_by: user.id,
        scheduled_at: scheduledAt,
      })
      .select('id, revision')
      .single()
    await user.client.rpc('submit_post', { p_post: p!.id })
    const { data: token } = await user.client.rpc('create_review_link', {
      p_brand: brandId,
      p_label: 'c',
    })
    const { error } = await anon().rpc('portal_decide', {
      p_token: token!,
      p_post: p!.id,
      p_revision: p!.revision,
      p_approve: true,
      p_name: 'Client',
    })
    if (error) throw error
    return p!.id
  }

  const jobFor = async (postId: string) =>
    (await admin().from('publish_jobs').select('*').eq('post_id', postId).single()).data!

  test('the connection secret is never readable by workspace members', async () => {
    const { error } = await user.client.from('publish_connections').select('secret_ciphertext')
    expect(error).not.toBeNull()
  })

  test('a due approved post is delivered once, signed, and marked published', async () => {
    // Arrange
    const postId = await approvedPost(new Date(Date.now() - 60_000).toISOString())
    // Act
    const summary = await runPublishWorker(admin())
    const again = await runPublishWorker(admin())
    // Assert
    expect(summary).toMatchObject({ enqueued: 1, succeeded: 1 })
    expect(again.processed).toBe(0)
    expect(received).toHaveLength(1)
    const [delivery] = received
    expect(
      verifySignature(SECRET, delivery!.body, String(delivery!.headers['x-postpilot-signature'])),
    ).toBe(true)
    const payload = JSON.parse(delivery!.body)
    expect(payload.post).toMatchObject({
      id: postId,
      caption: 'Hello world',
      channels: ['linkedin'],
      approved_by: 'Client',
    })
    expect(delivery!.headers['idempotency-key']).toBe(payload.delivery_id)
    const { data: post } = await admin()
      .from('posts')
      .select('status, published_at')
      .eq('id', postId)
      .single()
    expect(post?.status).toBe('published')
  })

  test('posts scheduled in the future are not sent early', async () => {
    await approvedPost(new Date(Date.now() + 3_600_000).toISOString())
    const summary = await runPublishWorker(admin())
    expect(summary.enqueued).toBe(0)
    expect(received).toHaveLength(0)
  })

  test('server errors are retried with backoff, then dead-lettered and retryable by a person', async () => {
    respondWith = 503
    const postId = await approvedPost(new Date(Date.now() - 60_000).toISOString())
    await runPublishWorker(admin())
    let job = await jobFor(postId)
    expect(job).toMatchObject({ status: 'failed', attempts: 1, response_status: 503 })
    expect(new Date(job.next_attempt_at).getTime()).toBeGreaterThan(Date.now())

    // Fast-forward through the remaining attempts.
    for (let i = 0; i < 2; i++) {
      await admin()
        .from('publish_jobs')
        .update({ next_attempt_at: new Date(Date.now() - 1000).toISOString() })
        .eq('id', job.id)
      await runPublishWorker(admin())
    }
    job = await jobFor(postId)
    expect(job).toMatchObject({ status: 'dead', attempts: 3 })
    const { data: post } = await admin()
      .from('posts')
      .select('status, publish_error')
      .eq('id', postId)
      .single()
    expect(post).toEqual({ status: 'approved', publish_error: 'Receiver responded with HTTP 503.' })

    // A person retries once the receiver is fixed; the same delivery id is reused (idempotent).
    respondWith = 200
    const ids = new Set(received.map((r) => r.headers['idempotency-key']))
    await user.client.rpc('retry_publish_job', { p_job: job.id })
    await runPublishWorker(admin(), { enqueueDue: false })
    expect((await jobFor(postId)).status).toBe('succeeded')
    expect(ids).toEqual(new Set([job.id]))
    expect(new Set(received.map((r) => r.headers['idempotency-key']))).toEqual(new Set([job.id]))
  })

  test('a rejected payload (4xx) is not retried', async () => {
    respondWith = 422
    const postId = await approvedPost(new Date(Date.now() - 60_000).toISOString())
    await runPublishWorker(admin())
    expect(await jobFor(postId)).toMatchObject({
      status: 'dead',
      attempts: 1,
      response_status: 422,
    })
  })

  test('a post edited after it was queued is not sent', async () => {
    const postId = await approvedPost(null)
    await user.client.rpc('enqueue_publish_now', { p_post: postId })
    await user.client.rpc('withdraw_post', { p_post: postId })
    await runPublishWorker(admin(), { enqueueDue: false })
    expect(received).toHaveLength(0)
    expect((await jobFor(postId)).last_error).toMatch(/edited or withdrawn/)
  })
})
