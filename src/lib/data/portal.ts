import 'server-only'
import { z } from 'zod'
import { CHANNEL_ORDER } from '@/lib/posts/channels'
import { STATUS_ORDER } from '@/lib/posts/status'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import type { PostChannel, PostStatus } from '@/lib/supabase/types'

const portalSchema = z.object({
  link: z.object({ label: z.string(), expires_at: z.string() }),
  brand: z.object({ id: z.string(), name: z.string(), color: z.string() }),
  agency: z.object({ name: z.string(), accent: z.string().nullable(), is_demo: z.boolean() }),
  posts: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      caption: z.string(),
      channels: z.array(z.enum(CHANNEL_ORDER as [PostChannel, ...PostChannel[]])),
      scheduled_at: z.string().nullable(),
      status: z.enum(STATUS_ORDER as [PostStatus, ...PostStatus[]]),
      revision: z.number(),
      media_paths: z.array(z.string()),
      approved_by: z.string().nullable(),
      approved_at: z.string().nullable(),
      comments: z.array(
        z.object({
          author_name: z.string(),
          is_client: z.boolean(),
          body: z.string(),
          created_at: z.string(),
        }),
      ),
    }),
  ),
})
export type PortalData = z.infer<typeof portalSchema> & { mediaUrls: Record<string, string> }

const MEDIA_TTL_SECONDS = 2 * 3600

/**
 * Resolves a review link. The token check happens in the database (security definer RPC); only
 * media paths that the RPC returned for this brand are signed, using the service role.
 */
export async function getPortal(token: string): Promise<PortalData | null> {
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(token)) return null
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('portal_get', { p_token: token })
  if (error) throw error
  if (!data) return null
  const portal = portalSchema.parse(data)
  const paths = portal.posts.flatMap((p) => p.media_paths)
  let mediaUrls: Record<string, string> = {}
  if (paths.length > 0) {
    const { data: signed, error: signError } = await createAdminClient()
      .storage.from('post-media')
      .createSignedUrls(paths, MEDIA_TTL_SECONDS)
    if (signError) throw signError
    mediaUrls = Object.fromEntries(
      signed.flatMap((s) => (s.path && s.signedUrl ? [[s.path, s.signedUrl]] : [])),
    )
  }
  return { ...portal, mediaUrls }
}
