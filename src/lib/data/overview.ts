import 'server-only'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const overviewSchema = z.object({
  drafts: z.number(),
  internal_review: z.number(),
  client_review: z.number(),
  changes_requested: z.number(),
  approved_upcoming: z.number(),
  scheduled_next_7d: z.number(),
  published_30d: z.number(),
  at_risk: z.number(),
  publish_failures: z.number(),
  avg_approval_hours: z.number().nullable(),
  first_pass_approval_pct: z.number().nullable(),
})
export type Overview = z.infer<typeof overviewSchema>

export async function getOverview(workspaceId: string, brandId: string | null = null) {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('pp_overview', {
    ws: workspaceId,
    p_brand: brandId ?? undefined,
  })
  if (error) throw error
  return overviewSchema.parse(data)
}

export async function getWeekly(workspaceId: string, weeks = 8) {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('pp_weekly', { ws: workspaceId, p_weeks: weeks })
  if (error) throw error
  return data.map((d) => ({
    week: d.week,
    scheduled: Number(d.scheduled),
    approved: Number(d.approved),
    published: Number(d.published),
  }))
}

export async function getMetrics(workspaceId: string, brandId: string | null, days: number) {
  const supabase = await createClient()
  const brand = brandId ?? undefined
  const [daily, byChannel, top] = await Promise.all([
    supabase.rpc('metrics_daily', { ws: workspaceId, p_brand: brand, p_days: days }),
    supabase.rpc('metrics_by_channel', { ws: workspaceId, p_brand: brand, p_days: days }),
    supabase.rpc('top_posts', { ws: workspaceId, p_brand: brand, p_days: days, p_limit: 8 }),
  ])
  for (const r of [daily, byChannel, top]) if (r.error) throw r.error
  return {
    daily: (daily.data ?? []).map((d) => ({
      date: d.date,
      impressions: Number(d.impressions),
      engagements: Number(d.engagements),
      clicks: Number(d.clicks),
    })),
    byChannel: (byChannel.data ?? []).map((d) => ({
      channel: d.channel,
      impressions: Number(d.impressions),
      engagements: Number(d.engagements),
      clicks: Number(d.clicks),
    })),
    top: (top.data ?? []).map((d) => ({
      postId: d.post_id,
      title: d.title,
      brandId: d.brand_id,
      impressions: Number(d.impressions),
      engagements: Number(d.engagements),
      clicks: Number(d.clicks),
    })),
  }
}
