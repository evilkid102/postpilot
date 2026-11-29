import { formatRelativeTime } from '@/lib/shared'
import { CheckCheck, Link2 } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { PageHeader } from '@/components/app/page-header'
import { BrandDot, ChannelChips, StatusBadge } from '@/components/posts/post-bits'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { can } from '@/lib/auth/permissions'
import { createClient } from '@/lib/supabase/server'
import type { PostStatus } from '@/lib/supabase/types'

export const metadata: Metadata = { title: 'Approvals' }

interface QueueRow {
  id: string
  title: string
  status: PostStatus
  channels: string[]
  scheduled_at: string | null
  updated_at: string
  approved_by: string | null
  brands: { name: string; color: string } | null
}

export default async function ApprovalsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const ctx = await getWorkspaceContext(slug)
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('posts')
    .select(
      'id, title, status, channels, scheduled_at, updated_at, approved_by, brands(name, color)',
    )
    .eq('workspace_id', ctx.workspace.id)
    .in('status', ['internal_review', 'client_review', 'changes_requested', 'approved'])
    .order('scheduled_at', { ascending: true, nullsFirst: false })
    .limit(400)
  if (error) throw error
  const rows = data as QueueRow[]
  const by = (s: PostStatus) => rows.filter((r) => r.status === s)
  const isManager = can(ctx.role, 'posts.review_internal')

  const sections: Array<{ status: PostStatus; title: string; empty: string }> = [
    {
      status: 'internal_review',
      title: isManager ? 'Needs your sign-off' : 'In internal review',
      empty: 'Nothing waiting for internal sign-off.',
    },
    {
      status: 'changes_requested',
      title: 'Changes requested',
      empty: 'No requested changes. Nice.',
    },
    {
      status: 'client_review',
      title: 'Waiting on clients',
      empty: 'Nothing is waiting on a client.',
    },
  ]

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Approvals"
        description="Where every post is in review. Clients approve from a review link, with no account needed."
        actions={
          <Link href={`/w/${slug}/brands`} className={buttonVariants({ variant: 'secondary' })}>
            <Link2 /> Review links
          </Link>
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        {sections.map((s) => (
          <Queue key={s.status} slug={slug} title={s.title} empty={s.empty} rows={by(s.status)} />
        ))}
      </div>
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCheck className="size-4 text-emerald-600" /> Approved, not yet published
          </CardTitle>
        </CardHeader>
        <ul className="divide-border divide-y">
          {by('approved').length === 0 && (
            <li className="text-muted-foreground px-5 pb-5 text-sm">No approved posts waiting.</li>
          )}
          {by('approved').map((p) => (
            <li key={p.id}>
              <Link
                href={`/w/${slug}/posts/${p.id}`}
                className="hover:bg-surface-muted/50 flex flex-wrap items-center gap-3 px-5 py-3 transition-colors"
              >
                <BrandDot color={p.brands?.color ?? '#999'} />
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">{p.title}</span>
                <span className="text-muted-foreground text-[12px]">
                  Approved by {p.approved_by ?? 'client'}
                </span>
                <span className="text-muted-foreground text-[12px]">
                  {p.scheduled_at
                    ? `Goes out ${formatRelativeTime(p.scheduled_at)}`
                    : 'Not scheduled'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  )
}

function Queue({
  slug,
  title,
  empty,
  rows,
}: {
  slug: string
  title: string
  empty: string
  rows: QueueRow[]
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between gap-2">
          {title}
          <span className="tabular text-muted-foreground text-[12.5px] font-normal">
            {rows.length}
          </span>
        </CardTitle>
      </CardHeader>
      <ul className="space-y-2 px-3 pb-3">
        {rows.length === 0 && <li className="text-muted-foreground px-2 pb-3 text-sm">{empty}</li>}
        {rows.map((p) => (
          <li key={p.id}>
            <Link
              href={`/w/${slug}/posts/${p.id}`}
              className="border-border hover:border-border-strong hover:shadow-card block rounded-lg border p-3 transition-[box-shadow,border-color]"
            >
              <span className="flex items-center gap-2 text-[13px] font-medium">
                <BrandDot color={p.brands?.color ?? '#999'} />
                <span className="truncate">{p.title}</span>
              </span>
              <span className="text-muted-foreground mt-1.5 flex flex-wrap items-center gap-2 text-[12px]">
                <ChannelChips channels={p.channels as never} />
                {p.scheduled_at ? (
                  <span>Due {formatRelativeTime(p.scheduled_at)}</span>
                ) : (
                  <span>Unscheduled</span>
                )}
                <StatusBadge status={p.status} className="ml-auto" />
              </span>
              <span className="text-muted-foreground mt-1 block text-[11.5px]">
                Last change {formatRelativeTime(p.updated_at)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  )
}
