import { Stagger, StaggerItem } from '@/components/motion'
import { formatRelativeTime } from '@/lib/shared'
import { AlertTriangle, ArrowRight, CalendarPlus, Clock, Plus, Sparkles } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { PageHeader } from '@/components/app/page-header'
import { WeeklyChart } from '@/components/charts/charts'
import { KpiCard } from '@/components/charts/kpi-card'
import { BrandDot, ChannelChips, StatusBadge } from '@/components/posts/post-bits'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { getOverview, getWeekly } from '@/lib/data/overview'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Overview' }

const CLIENT_ACTIONS = ['post.client_approved', 'post.changes_requested', 'post.client_commented']
const ACTION_VERB: Record<string, string> = {
  'post.client_approved': 'approved',
  'post.changes_requested': 'asked for changes to',
  'post.client_commented': 'commented on',
}

export default async function OverviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const ctx = await getWorkspaceContext(slug)
  const ws = ctx.workspace.id
  const supabase = await createClient()
  const now = new Date()
  const soon = new Date(now.getTime() + 48 * 3600_000)

  const [overview, weekly, upcoming, atRisk, clientActivity, { count: brandCount }] =
    await Promise.all([
      getOverview(ws),
      getWeekly(ws, 8),
      supabase
        .from('posts')
        .select('id, title, status, channels, scheduled_at, brands(name, color)')
        .eq('workspace_id', ws)
        .gte('scheduled_at', now.toISOString())
        .neq('status', 'published')
        .order('scheduled_at')
        .limit(6),
      supabase
        .from('posts')
        .select('id, title, status, scheduled_at, publish_error, brands(name, color)')
        .eq('workspace_id', ws)
        .or(
          `and(scheduled_at.lt.${soon.toISOString()},status.in.(draft,internal_review,client_review,changes_requested)),and(status.eq.approved,publish_error.not.is.null)`,
        )
        .order('scheduled_at')
        .limit(6),
      supabase
        .from('activity_log')
        .select('id, action, metadata, created_at')
        .eq('workspace_id', ws)
        .in('action', CLIENT_ACTIONS)
        .order('created_at', { ascending: false })
        .limit(6),
      supabase
        .from('brands')
        .select('id', { count: 'exact', head: true })
        .eq('workspace_id', ws)
        .eq('is_archived', false),
    ])

  const hasBrands = (brandCount ?? 0) > 0
  const firstName = (ctx.user.fullName || '').split(' ')[0]

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title={firstName ? `Hi ${firstName}` : 'Overview'}
        description="What’s going out, what’s waiting on clients, and what needs you."
        actions={
          hasBrands ? (
            <>
              <Link
                href={`/w/${slug}/calendar?brief=1`}
                className={buttonVariants({ variant: 'secondary' })}
              >
                <Sparkles /> Plan from a brief
              </Link>
              <Link href={`/w/${slug}/posts/new`} className={buttonVariants()}>
                <Plus /> New post
              </Link>
            </>
          ) : undefined
        }
      />

      {!hasBrands && (
        <Card className="mb-6 p-6">
          <h2 className="font-display text-lg font-semibold">
            Set up your first client in three steps
          </h2>
          <ol className="text-muted-foreground mt-3 list-decimal space-y-1.5 pl-5 text-sm">
            <li>Add a client brand with its colour and voice.</li>
            <li>Draft a few posts, or generate a week of drafts from a brief.</li>
            <li>Share a review link. Your client approves without creating an account.</li>
          </ol>
          <Link href={`/w/${slug}/brands?new=1`} className={buttonVariants({ className: 'mt-4' })}>
            <Plus /> Add a client brand
          </Link>
        </Card>
      )}

      <Stagger className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StaggerItem>
          <KpiCard label="Scheduled, next 7 days" value={overview.scheduled_next_7d} />
        </StaggerItem>
        <StaggerItem>
          <KpiCard
            label="Waiting on clients"
            value={overview.client_review}
            hint="Posts sent for client approval that haven’t been decided yet."
          />
        </StaggerItem>
        <StaggerItem>
          <KpiCard label="Changes requested" value={overview.changes_requested} />
        </StaggerItem>
        <StaggerItem>
          <KpiCard label="Approved & ready" value={overview.approved_upcoming} />
        </StaggerItem>
        <StaggerItem className="col-span-2 lg:col-span-1">
          <KpiCard
            label="Avg. client approval"
            value={overview.avg_approval_hours}
            kind="hours"
            hint="Hours from sending a post to the client until they approve it, over the last 30 days."
            footer={
              overview.first_pass_approval_pct === null
                ? 'No client decisions in 30 days'
                : `${overview.first_pass_approval_pct}% approved first time`
            }
          />
        </StaggerItem>
      </Stagger>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="size-4 text-amber-600" /> Needs attention
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {(atRisk.data ?? []).length === 0 ? (
                <p className="text-muted-foreground py-4 text-sm">
                  Nothing urgent. Every post due in the next 48 hours is approved.
                </p>
              ) : (
                <ul className="divide-border divide-y">
                  {(atRisk.data ?? []).map((p) => (
                    <li key={p.id}>
                      <Link
                        href={`/w/${slug}/posts/${p.id}`}
                        className="group flex items-center gap-3 py-2.5"
                      >
                        <BrandDot color={p.brands?.color ?? '#999'} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13.5px] font-medium">
                            {p.title}
                          </span>
                          <span className="text-muted-foreground block text-[12px]">
                            {p.publish_error
                              ? `Publishing failed: ${p.publish_error}`
                              : p.scheduled_at && new Date(p.scheduled_at) < now
                                ? `Was due ${formatRelativeTime(p.scheduled_at)}, still not approved`
                                : `Due ${formatRelativeTime(p.scheduled_at!)}, not approved yet`}
                          </span>
                        </span>
                        <StatusBadge status={p.status} />
                        <ArrowRight className="text-muted-foreground size-4 transition-transform group-hover:translate-x-0.5" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Posts per week</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <WeeklyChart data={weekly} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="size-4" /> Up next
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {(upcoming.data ?? []).length === 0 ? (
                <div className="py-4 text-center">
                  <p className="text-muted-foreground text-sm">Nothing scheduled yet.</p>
                  {hasBrands && (
                    <Link
                      href={`/w/${slug}/calendar`}
                      className={buttonVariants({
                        variant: 'secondary',
                        size: 'sm',
                        className: 'mt-3',
                      })}
                    >
                      <CalendarPlus /> Open calendar
                    </Link>
                  )}
                </div>
              ) : (
                <ul className="space-y-3">
                  {(upcoming.data ?? []).map((p) => (
                    <li key={p.id}>
                      <Link
                        href={`/w/${slug}/posts/${p.id}`}
                        className="hover:bg-surface-muted -mx-2 block rounded-md px-2 py-1.5 transition-colors"
                      >
                        <span className="flex items-center gap-2 text-[13px] font-medium">
                          <BrandDot color={p.brands?.color ?? '#999'} />
                          <span className="truncate">{p.title}</span>
                        </span>
                        <span className="text-muted-foreground mt-1 flex items-center gap-2 text-[12px]">
                          <time dateTime={p.scheduled_at!}>
                            {formatRelativeTime(p.scheduled_at!)}
                          </time>
                          <ChannelChips channels={p.channels} />
                          <StatusBadge status={p.status} className="ml-auto" />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Client activity</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {(clientActivity.data ?? []).length === 0 ? (
                <p className="text-muted-foreground py-2 text-sm">
                  Client approvals and comments from the portal show up here.
                </p>
              ) : (
                <ul className="space-y-3 text-[13px]">
                  {(clientActivity.data ?? []).map((a) => {
                    const m = (a.metadata ?? {}) as Record<string, string>
                    return (
                      <li key={a.id}>
                        <span className="font-medium">{m.reviewer ?? 'Client'}</span>{' '}
                        {ACTION_VERB[a.action]}{' '}
                        {m.post_id ? (
                          <Link
                            href={`/w/${slug}/posts/${m.post_id}`}
                            className="text-accent hover:underline"
                          >
                            {m.title}
                          </Link>
                        ) : (
                          m.title
                        )}
                        <span className="text-muted-foreground block text-[12px]">
                          {formatRelativeTime(a.created_at)}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
