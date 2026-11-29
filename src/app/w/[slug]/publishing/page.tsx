import { formatRelativeTime } from '@/lib/shared'
import { CheckCircle2, CircleDashed, ExternalLink, Webhook } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { PageHeader } from '@/components/app/page-header'
import { BrandDot } from '@/components/posts/post-bits'
import { Badge, type BadgeTone } from '@/components/ui/badge'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { can, isBlockedInDemo } from '@/lib/auth/permissions'
import { getBrands } from '@/lib/data/posts'
import { features } from '@/lib/env'
import { PROVIDERS } from '@/lib/publishing/providers'
import { createClient } from '@/lib/supabase/server'
import type { PublishJobStatus } from '@/lib/supabase/types'
import { ConnectionActions, ConnectionDialog, RetryJobButton } from './publishing-controls'

export const metadata: Metadata = { title: 'Publishing' }

const JOB_TONE: Record<PublishJobStatus, [BadgeTone, string]> = {
  queued: ['neutral', 'Queued'],
  running: ['blue', 'Sending'],
  succeeded: ['green', 'Delivered'],
  failed: ['amber', 'Retrying'],
  dead: ['red', 'Failed'],
}

export default async function PublishingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const ctx = await getWorkspaceContext(slug)
  const supabase = await createClient()
  const [brands, { data: connections }, { data: jobs }] = await Promise.all([
    getBrands(ctx.workspace.id),
    supabase
      .from('publish_connections')
      .select('id, brand_id, url, is_active, last_success_at, last_error')
      .eq('workspace_id', ctx.workspace.id),
    supabase
      .from('publish_jobs')
      .select(
        'id, status, attempts, max_attempts, response_status, last_error, created_at, next_attempt_at, finished_at, posts(id, title, status, revision, brands(name, color)), revision',
      )
      .eq('workspace_id', ctx.workspace.id)
      .order('created_at', { ascending: false })
      .limit(50),
  ])
  const canManage =
    can(ctx.role, 'publishing.manage') &&
    !(ctx.workspace.is_demo && isBlockedInDemo('publishing.manage'))
  const hostname = (u: string) => {
    try {
      return new URL(u).host
    } catch {
      return u
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Publishing"
        description="Approved posts are delivered at their scheduled time to each client’s destination, with retries."
      />

      {!features.publishing && (
        <p className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-800 dark:border-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          Publishing is disabled on this server: set <code>CONNECTIONS_ENCRYPTION_KEY</code> to
          enable webhook destinations. Posts can still be marked as published manually.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Webhook className="size-4" /> Destinations by client
            </CardTitle>
          </CardHeader>
          <ul className="divide-border divide-y">
            {brands.length === 0 && (
              <li className="text-muted-foreground px-5 pb-5 text-sm">Add a client brand first.</li>
            )}
            {brands.map((b) => {
              const c = (connections ?? []).find((x) => x.brand_id === b.id)
              return (
                <li key={b.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                  <BrandDot color={b.color} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-medium">{b.name}</p>
                    {c ? (
                      <p className="text-muted-foreground text-[12px]">
                        <span className="money">{hostname(c.url)}</span> ·{' '}
                        {c.is_active ? 'active' : 'paused'}
                        {c.last_success_at &&
                          ` · last delivery ${formatRelativeTime(c.last_success_at)}`}
                        {c.last_error && (
                          <span className="block text-red-600 dark:text-red-400">
                            Last error: {c.last_error}
                          </span>
                        )}
                      </p>
                    ) : (
                      <p className="text-muted-foreground text-[12px]">
                        Not connected. Approved posts can be marked as published manually.
                      </p>
                    )}
                  </div>
                  {canManage && features.publishing && (
                    <div className="flex flex-wrap items-center gap-1">
                      <ConnectionDialog
                        slug={slug}
                        brandId={b.id}
                        brandName={b.name}
                        currentUrl={c?.url}
                      />
                      {c && (
                        <ConnectionActions slug={slug} connectionId={c.id} isActive={c.is_active} />
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Available integrations</CardTitle>
          </CardHeader>
          <ul className="space-y-3 px-5 pb-5">
            {PROVIDERS.map((p) => (
              <li key={p.id} className="text-[13px]">
                <p className="flex items-center gap-2 font-medium">
                  {p.status === 'available' ? (
                    <CheckCircle2 className="size-4 text-emerald-600" />
                  ) : (
                    <CircleDashed className="text-muted-foreground size-4" />
                  )}
                  {p.name}
                  <Badge tone={p.status === 'available' ? 'green' : 'neutral'} className="ml-auto">
                    {p.status === 'available' ? 'Available' : 'Requires platform approval'}
                  </Badge>
                </p>
                <p className="text-muted-foreground mt-0.5 pl-6 text-[12px]">
                  {p.description}{' '}
                  {p.docsUrl && (
                    <a
                      href={p.docsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-accent inline-flex items-center gap-0.5 hover:underline"
                    >
                      Docs <ExternalLink className="size-3" />
                    </a>
                  )}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="mt-6 overflow-hidden">
        <CardHeader>
          <CardTitle>Delivery log</CardTitle>
        </CardHeader>
        {(jobs ?? []).length === 0 ? (
          <p className="text-muted-foreground px-5 pb-5 text-sm">
            No deliveries yet. They appear here once an approved post with a connected destination
            reaches its time.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="bg-surface-muted/50 text-muted-foreground text-[12px]">
                <tr>
                  {['Post', 'Status', 'Attempts', 'Response', 'When', ''].map((h) => (
                    <th key={h} scope="col" className="px-4 py-2 text-left font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                {(jobs ?? []).map((j) => {
                  const [tone, label] = JOB_TONE[j.status]
                  const post = j.posts
                  const canRetry =
                    j.status === 'dead' &&
                    post?.status === 'approved' &&
                    post.revision === j.revision &&
                    features.publishing
                  return (
                    <tr key={j.id}>
                      <td className="px-4 py-2.5">
                        {post ? (
                          <Link
                            href={`/w/${slug}/posts/${post.id}`}
                            className="flex items-center gap-2 font-medium hover:underline"
                          >
                            <BrandDot color={post.brands?.color ?? '#999'} /> {post.title}
                          </Link>
                        ) : (
                          'Deleted post'
                        )}
                        {j.last_error && (
                          <span className="block text-[12px] text-red-600 dark:text-red-400">
                            {j.last_error}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge tone={tone}>{label}</Badge>
                      </td>
                      <td className="tabular px-4 py-2.5">
                        {j.attempts}/{j.max_attempts}
                      </td>
                      <td className="tabular text-muted-foreground px-4 py-2.5">
                        {j.response_status ? `HTTP ${j.response_status}` : '–'}
                      </td>
                      <td className="text-muted-foreground px-4 py-2.5 whitespace-nowrap">
                        {j.status === 'failed'
                          ? `Next try ${formatRelativeTime(j.next_attempt_at)}`
                          : formatRelativeTime(j.finished_at ?? j.created_at)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {canRetry && <RetryJobButton slug={slug} jobId={j.id} />}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
