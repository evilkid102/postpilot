import 'server-only'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import type { Brand, Post } from '@/lib/supabase/types'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export function isUuid(value: string | undefined | null): value is string {
  return typeof value === 'string' && UUID.test(value)
}

export type PostWithBrand = Post & { brands: Pick<Brand, 'id' | 'name' | 'color'> | null }

const POST_WITH_BRAND = '*, brands(id, name, color)' as const

export const getBrands = cache(async (workspaceId: string, includeArchived = false) => {
  const supabase = await createClient()
  let query = supabase.from('brands').select('*').eq('workspace_id', workspaceId).order('name')
  if (!includeArchived) query = query.eq('is_archived', false)
  const { data, error } = await query
  if (error) throw error
  return data
})

/** Posts scheduled in [from, to), plus unscheduled drafts when asked. RLS scopes to the tenant. */
export async function getPostsInRange(
  workspaceId: string,
  range: { from: Date; to: Date },
  brandId: string | null,
): Promise<PostWithBrand[]> {
  const supabase = await createClient()
  let query = supabase
    .from('posts')
    .select(POST_WITH_BRAND)
    .eq('workspace_id', workspaceId)
    .gte('scheduled_at', range.from.toISOString())
    .lt('scheduled_at', range.to.toISOString())
    .order('scheduled_at')
    .limit(1000)
  if (brandId) query = query.eq('brand_id', brandId)
  const { data, error } = await query
  if (error) throw error
  return data
}

export async function getUnscheduledPosts(workspaceId: string, brandId: string | null) {
  const supabase = await createClient()
  let query = supabase
    .from('posts')
    .select(POST_WITH_BRAND)
    .eq('workspace_id', workspaceId)
    .is('scheduled_at', null)
    .neq('status', 'published')
    .order('created_at', { ascending: false })
    .limit(50)
  if (brandId) query = query.eq('brand_id', brandId)
  const { data, error } = await query
  if (error) throw error
  return data
}

/** A single post with everything the editor needs. 404s for other tenants' posts. */
export async function getPostDetail(workspaceId: string, postId: string) {
  if (!isUuid(postId)) notFound()
  const supabase = await createClient()
  const { data: post } = await supabase
    .from('posts')
    .select(POST_WITH_BRAND)
    .eq('id', postId)
    .eq('workspace_id', workspaceId)
    .maybeSingle()
  if (!post) notFound()
  const [comments, events, jobs] = await Promise.all([
    supabase.from('post_comments').select('*').eq('post_id', postId).order('created_at'),
    supabase.from('post_events').select('*').eq('post_id', postId).order('created_at'),
    supabase
      .from('publish_jobs')
      .select('*')
      .eq('post_id', postId)
      .order('created_at', { ascending: false }),
  ])
  for (const r of [comments, events, jobs]) if (r.error) throw r.error
  return { post, comments: comments.data ?? [], events: events.data ?? [], jobs: jobs.data ?? [] }
}

export async function signMediaUrls(paths: string[], ttlSeconds = 3600) {
  if (paths.length === 0) return {}
  const supabase = await createClient()
  const { data, error } = await supabase.storage
    .from('post-media')
    .createSignedUrls(paths, ttlSeconds)
  if (error) throw error
  return Object.fromEntries(
    data.flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl]] : [])),
  )
}
