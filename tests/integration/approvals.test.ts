// @vitest-environment node
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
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

/**
 * Database-level guarantees for PostPilot: tenant isolation, the approval state machine, and the
 * token-scoped client portal. These hold no matter what the UI does.
 */
describe.skipIf(!hasDatabase)('PostPilot isolation & approval workflow', () => {
  let alice: TestUser
  let bob: TestUser
  let wsA: { id: string }
  let wsB: { id: string }
  let brandA: string
  let brandB: string

  async function brand(user: TestUser, ws: string, name: string) {
    const { data, error } = await user.client
      .from('brands')
      .insert({ workspace_id: ws, name })
      .select('id')
      .single()
    if (error) throw error
    return data.id
  }

  async function post(
    user: TestUser,
    ws: string,
    br: string,
    overrides: Record<string, unknown> = {},
  ) {
    const { data, error } = await user.client
      .from('posts')
      .insert({
        workspace_id: ws,
        brand_id: br,
        title: 'Launch',
        caption: 'Our new menu lands Friday.',
        channels: ['instagram'],
        created_by: user.id,
        ...overrides,
      })
      .select('id, revision')
      .single()
    if (error) throw error
    return data
  }

  async function status(id: string) {
    const { data } = await admin().from('posts').select('status, revision').eq('id', id).single()
    return data
  }

  async function reviewLink(user: TestUser, br: string) {
    const { data, error } = await user.client.rpc('create_review_link', {
      p_brand: br,
      p_label: 'Client',
    })
    if (error) throw error
    return data
  }

  beforeAll(async () => {
    alice = await createUser('alice')
    bob = await createUser('bob')
    wsA = await createWorkspace(alice, 'Alpha Social')
    wsB = await createWorkspace(bob, 'Bravo Social')
    brandA = await brand(alice, wsA.id, 'Alpha Client')
    brandB = await brand(bob, wsB.id, 'Bravo Client')
  })

  afterAll(async () => {
    await deleteUsers([alice, bob])
  })

  test('an agency cannot read another agency’s brands, posts or comments', async () => {
    const p = await post(bob, wsB.id, brandB)
    await bob.client.from('post_comments').insert({
      workspace_id: wsB.id,
      post_id: p.id,
      author_id: bob.id,
      author_name: 'Bob',
      body: 'secret',
    })
    const [b, ps, c] = await Promise.all([
      alice.client.from('brands').select('id').eq('id', brandB),
      alice.client.from('posts').select('id').eq('id', p.id),
      alice.client.from('post_comments').select('id').eq('post_id', p.id),
    ])
    expect([b.data, ps.data, c.data]).toEqual([[], [], []])
  })

  test('a post cannot point at another agency’s brand (composite FK)', async () => {
    const { error } = await alice.client
      .from('posts')
      .insert({ workspace_id: wsA.id, brand_id: brandB, title: 'x', created_by: alice.id })
    expect(error).not.toBeNull()
  })

  test('status cannot be set directly; posts must go through the workflow', async () => {
    const p = await post(alice, wsA.id, brandA)
    const insertApproved = await alice.client.from('posts').insert({
      workspace_id: wsA.id,
      brand_id: brandA,
      title: 'x',
      status: 'approved',
      created_by: alice.id,
    })
    const update = await alice.client
      .from('posts')
      .update({ status: 'approved' } as never)
      .eq('id', p.id)
    expect(insertApproved.error).not.toBeNull()
    expect(update.error?.code).toBe('42501')
  })

  test('submitting needs a caption and a channel', async () => {
    const p = await post(alice, wsA.id, brandA, { caption: '', channels: [] })
    const { error } = await alice.client.rpc('submit_post', { p_post: p.id })
    expect(error?.message).toMatch(/channel/)
  })

  test('the client approves through the portal with no account, and the decision is recorded', async () => {
    // Arrange
    const p = await post(alice, wsA.id, brandA)
    await alice.client.rpc('submit_post', { p_post: p.id })
    const token = await reviewLink(alice, brandA)
    // Act
    const portal = await anon().rpc('portal_get', { p_token: token })
    const decision = await anon().rpc('portal_decide', {
      p_token: token,
      p_post: p.id,
      p_revision: p.revision,
      p_approve: true,
      p_name: 'Maya',
      p_comment: 'Love it',
    })
    // Assert
    const posts = (portal.data as { posts: { id: string }[] }).posts
    expect(posts.map((x) => x.id)).toContain(p.id)
    expect(decision.error).toBeNull()
    const { data: row } = await admin()
      .from('posts')
      .select('status, approved_by')
      .eq('id', p.id)
      .single()
    expect(row).toEqual({ status: 'approved', approved_by: 'Maya' })
    const { data: events } = await alice.client
      .from('post_events')
      .select('to_status, actor_name')
      .eq('post_id', p.id)
      .order('created_at')
    expect(events?.map((e) => e.to_status)).toEqual(['client_review', 'approved'])
    expect(events?.[1]?.actor_name).toBe('Maya (client)')
  })

  test('a stale client approval is rejected if the post changed after they opened it', async () => {
    const p = await post(alice, wsA.id, brandA)
    await alice.client.rpc('submit_post', { p_post: p.id })
    const token = await reviewLink(alice, brandA)
    await alice.client
      .from('posts')
      .update({ caption: 'Edited while the client was looking' })
      .eq('id', p.id)
    const { error } = await anon().rpc('portal_decide', {
      p_token: token,
      p_post: p.id,
      p_revision: p.revision,
      p_approve: true,
      p_name: 'Maya',
    })
    expect(error?.message).toMatch(/updated after you opened it/)
    expect((await status(p.id))?.status).toBe('client_review')
  })

  test('editing an approved post sends it back to draft for re-approval', async () => {
    const p = await post(alice, wsA.id, brandA)
    await alice.client.rpc('submit_post', { p_post: p.id })
    const token = await reviewLink(alice, brandA)
    await anon().rpc('portal_decide', {
      p_token: token,
      p_post: p.id,
      p_revision: p.revision,
      p_approve: true,
      p_name: 'Maya',
    })
    // Rescheduling alone keeps the approval…
    await alice.client
      .from('posts')
      .update({ scheduled_at: new Date(Date.now() + 86_400_000).toISOString() })
      .eq('id', p.id)
    expect((await status(p.id))?.status).toBe('approved')
    // …but changing the content does not.
    await alice.client.from('posts').update({ caption: 'Different words' }).eq('id', p.id)
    expect(await status(p.id)).toEqual({ status: 'draft', revision: p.revision + 1 })
  })

  test('requesting changes needs a comment; internal notes never reach the portal', async () => {
    const p = await post(alice, wsA.id, brandA)
    await alice.client.rpc('submit_post', { p_post: p.id })
    await alice.client.from('post_comments').insert({
      workspace_id: wsA.id,
      post_id: p.id,
      author_id: alice.id,
      author_name: 'Alice',
      is_internal: true,
      body: 'Client is fussy about fonts',
    })
    const token = await reviewLink(alice, brandA)
    const noComment = await anon().rpc('portal_decide', {
      p_token: token,
      p_post: p.id,
      p_revision: p.revision,
      p_approve: false,
      p_name: 'Maya',
    })
    expect(noComment.error?.message).toMatch(/what to change/)
    const portal = await anon().rpc('portal_get', { p_token: token })
    const shown = (
      portal.data as { posts: { id: string; comments: { body: string }[] }[] }
    ).posts.find((x) => x.id === p.id)
    expect(shown?.comments.map((c) => c.body)).not.toContain('Client is fussy about fonts')
  })

  test('a review link only exposes its own brand, and revoked or bogus tokens see nothing', async () => {
    const other = await brand(alice, wsA.id, 'Second brand').catch(() => null) // free plan: 1 brand
    expect(other).toBeNull()
    const pB = await post(bob, wsB.id, brandB)
    await bob.client.rpc('submit_post', { p_post: pB.id })
    const tokenA = await reviewLink(alice, brandA)
    const crossBrand = await anon().rpc('portal_decide', {
      p_token: tokenA,
      p_post: pB.id,
      p_revision: 1,
      p_approve: true,
      p_name: 'Eve',
    })
    expect(crossBrand.error).not.toBeNull()
    expect((await anon().rpc('portal_get', { p_token: 'not-a-real-token-123456' })).data).toBeNull()

    const { data: link } = await alice.client
      .from('review_links')
      .select('id')
      .order('created_at', { ascending: false })
      .limit(1)
      .single()
    await alice.client
      .from('review_links')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', link!.id)
    expect((await anon().rpc('portal_get', { p_token: tokenA })).data).toBeNull()
  })

  test('review tokens are stored only as hashes', async () => {
    const token = await reviewLink(alice, brandA)
    const { data } = await admin().from('review_links').select('token_hash').eq('brand_id', brandA)
    expect(data?.some((r) => r.token_hash === token)).toBe(false)
    expect(data?.every((r) => /^[0-9a-f]{64}$/.test(r.token_hash))).toBe(true)
  })

  test('internal sign-off is a Business feature and only owners/admins can give it', async () => {
    const blocked = await alice.client
      .from('brands')
      .update({ require_internal_approval: true })
      .eq('id', brandA)
    expect(blocked.error?.message).toMatch(/Business plan/)
    await setPlan(wsA.id, 'business')
    await alice.client.from('brands').update({ require_internal_approval: true }).eq('id', brandA)
    const p = await post(alice, wsA.id, brandA)
    const { data: target } = await alice.client.rpc('submit_post', { p_post: p.id })
    expect(target).toBe('internal_review')
    const { data: signedOff } = await alice.client.rpc('review_post_internal', {
      p_post: p.id,
      p_approve: true,
    })
    expect(signedOff).toBe('client_review')
    await alice.client.from('brands').update({ require_internal_approval: false }).eq('id', brandA)
    await setPlan(wsA.id, 'free')
  })

  test('the free plan caps scheduled posts per month in the database', async () => {
    const month = new Date(Date.UTC(2031, 4, 10, 9)).toISOString()
    const rows = Array.from({ length: 30 }, (_, i) => ({
      workspace_id: wsB.id,
      brand_id: brandB,
      title: `P${i}`,
      created_by: bob.id,
      scheduled_at: month,
    }))
    const first = await bob.client.from('posts').insert(rows)
    expect(first.error).toBeNull()
    const overflow = await bob.client.from('posts').insert({
      workspace_id: wsB.id,
      brand_id: brandB,
      title: 'One too many',
      created_by: bob.id,
      scheduled_at: month,
    })
    expect(overflow.error?.message).toMatch(/scheduled post limit/)
  })

  test('published posts are frozen', async () => {
    const p = await post(alice, wsA.id, brandA)
    await alice.client.rpc('submit_post', { p_post: p.id })
    const token = await reviewLink(alice, brandA)
    await anon().rpc('portal_decide', {
      p_token: token,
      p_post: p.id,
      p_revision: p.revision,
      p_approve: true,
      p_name: 'Maya',
    })
    await alice.client.rpc('mark_post_published', {
      p_post: p.id,
      p_url: 'https://example.com/p/1',
    })
    const edit = await alice.client
      .from('posts')
      .update({ caption: 'rewrite history' })
      .eq('id', p.id)
    expect(edit.error?.message).toMatch(/published posts cannot be edited/)
  })

  test('outsiders cannot use another agency’s workflow RPCs', async () => {
    const p = await post(bob, wsB.id, brandB)
    const results = await Promise.all([
      alice.client.rpc('submit_post', { p_post: p.id }),
      alice.client.rpc('create_review_link', { p_brand: brandB, p_label: 'steal' }),
      alice.client.rpc('enqueue_publish_now', { p_post: p.id }),
    ])
    expect(results.every((r) => r.error !== null)).toBe(true)
  })

  test('worker-only queue functions are not callable by users', async () => {
    const { error } = await alice.client.rpc('claim_publish_jobs', { p_limit: 5 })
    expect(error).not.toBeNull()
  })
})
