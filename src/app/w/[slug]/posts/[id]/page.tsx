import type { Metadata } from 'next'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { getBrands, getPostDetail, signMediaUrls } from '@/lib/data/posts'
import { features } from '@/lib/env'
import { availableActions } from '@/lib/posts/status'
import { createClient } from '@/lib/supabase/server'
import { PostActivity } from '../post-activity'
import { PostEditor } from '../post-editor'

export const metadata: Metadata = { title: 'Post' }

export default async function PostPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>
}) {
  const { slug, id } = await params
  const ctx = await getWorkspaceContext(slug)
  const [{ post, comments, events, jobs }, brands] = await Promise.all([
    getPostDetail(ctx.workspace.id, id),
    getBrands(ctx.workspace.id, true),
  ])
  const supabase = await createClient()
  const [urls, { data: connection }] = await Promise.all([
    signMediaUrls(post.media_paths),
    supabase
      .from('publish_connections')
      .select('id')
      .eq('brand_id', post.brand_id)
      .eq('is_active', true)
      .maybeSingle(),
  ])
  const brand = brands.find((b) => b.id === post.brand_id)
  const actions = availableActions(post.status, {
    role: ctx.role,
    isAuthor: post.created_by === ctx.user.id,
    hasPublishing: Boolean(connection) && features.publishing,
  })

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-8 md:py-8">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">{post.title}</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          {brand?.name} · revision {post.revision}
          {post.ai_generated ? ' · drafted with AI' : ''}
        </p>
      </div>
      <PostEditor
        slug={slug}
        brands={brands.map((b) => ({
          id: b.id,
          name: b.name,
          color: b.color,
          defaultChannels: b.default_channels,
        }))}
        post={{
          id: post.id,
          brandId: post.brand_id,
          title: post.title,
          caption: post.caption,
          channels: post.channels,
          scheduledAt: post.scheduled_at,
          media: post.media_paths.map((path) => ({ path, url: urls[path] ?? '' })),
        }}
        isLocked={!actions.includes('edit')}
        aiMode={features.ai ? 'live' : 'demo'}
        workflow={{
          status: post.status,
          actions,
          publishError: post.publish_error,
          publishedUrl: post.published_url,
          requiresInternal: brand?.require_internal_approval ?? false,
        }}
      />
      <PostActivity slug={slug} postId={post.id} comments={comments} events={events} jobs={jobs} />
    </div>
  )
}
