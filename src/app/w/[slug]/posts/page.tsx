import { ListTodo, Plus, Search } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { PageHeader } from '@/components/app/page-header'
import { buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/misc'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { getBrands, isUuid } from '@/lib/data/posts'
import { isPostStatus, STATUS_META, STATUS_ORDER } from '@/lib/posts/status'
import { createClient } from '@/lib/supabase/server'
import { cn } from '@/lib/utils'
import { PostsTable } from './posts-table'

export const metadata: Metadata = { title: 'Posts' }

const MAX_ROWS = 300
const isDay = (v?: string) => /^\d{4}-\d{2}-\d{2}$/.test(v ?? '')

export default async function PostsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ status?: string; brand?: string; q?: string; from?: string; to?: string }>
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams])
  const ctx = await getWorkspaceContext(slug)
  const brands = await getBrands(ctx.workspace.id, true)
  const status = sp.status && isPostStatus(sp.status) ? sp.status : null
  const brandId = isUuid(sp.brand) ? sp.brand : null
  const q = (sp.q ?? '').trim().slice(0, 100)

  const supabase = await createClient()
  let query = supabase
    .from('posts')
    .select(
      'id, title, caption, status, channels, scheduled_at, updated_at, ai_generated, brands(name, color)',
    )
    .eq('workspace_id', ctx.workspace.id)
    .order('scheduled_at', { ascending: false, nullsFirst: true })
    .limit(MAX_ROWS)
  if (status) query = query.eq('status', status)
  if (brandId) query = query.eq('brand_id', brandId)
  // Escape LIKE wildcards so a search for "50%" means the literal text.
  if (q) query = query.ilike('title', `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`)
  if (isDay(sp.from)) query = query.gte('scheduled_at', `${sp.from}T00:00:00`)
  if (isDay(sp.to))
    query = query.lt(
      'scheduled_at',
      new Date(Date.parse(`${sp.to}T00:00:00Z`) + 2 * 86_400_000).toISOString(),
    )
  const { data, error } = await query
  if (error) throw error

  const link = (overrides: Record<string, string | null>) => {
    const next = new URLSearchParams()
    const merged = { status, brand: brandId, q: q || null, ...overrides }
    for (const [k, v] of Object.entries(merged)) if (v) next.set(k, v)
    const s = next.toString()
    return `/w/${slug}/posts${s ? `?${s}` : ''}`
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Posts"
        description="Every post across your clients, newest schedule first."
        actions={
          <Link href={`/w/${slug}/posts/new`} className={buttonVariants()}>
            <Plus /> New post
          </Link>
        }
      />
      <nav aria-label="Filter by status" className="mb-4 flex flex-wrap gap-2">
        {[null, ...STATUS_ORDER].map((s) => (
          <Link
            key={s ?? 'all'}
            href={link({ status: s })}
            aria-current={s === status ? 'true' : undefined}
            className={cn(
              'inline-flex h-8 items-center rounded-full border px-3 text-[12.5px] font-medium transition-colors',
              s === status
                ? 'border-foreground bg-foreground text-background'
                : 'border-border bg-surface text-muted-foreground hover:text-foreground',
            )}
          >
            {s ? STATUS_META[s].label : 'All'}
          </Link>
        ))}
      </nav>
      <Card className="overflow-hidden">
        <form
          className="border-border flex flex-wrap items-center gap-3 border-b p-3"
          action={`/w/${slug}/posts`}
        >
          {status && <input type="hidden" name="status" value={status} />}
          <div className="relative w-full max-w-xs">
            <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
            <input
              name="q"
              defaultValue={q}
              placeholder="Search titles"
              aria-label="Search posts"
              className="border-border bg-surface focus-visible:ring-ring h-8 w-full rounded-md border pr-3 pl-8 text-[13px]"
            />
          </div>
          <select
            name="brand"
            defaultValue={brandId ?? ''}
            aria-label="Client"
            className="border-border bg-surface h-8 rounded-md border px-2 text-[13px]"
          >
            <option value="">All clients</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <button type="submit" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
            Apply
          </button>
          <span className="tabular text-muted-foreground ml-auto text-[12.5px]">
            {data.length === MAX_ROWS ? `Showing the latest ${MAX_ROWS}` : `${data.length} posts`}
          </span>
        </form>
        {data.length === 0 ? (
          <EmptyState
            icon={<ListTodo />}
            title={status || brandId || q ? 'No posts match these filters' : 'No posts yet'}
            description={
              status || brandId || q
                ? 'Try clearing a filter.'
                : 'Create a post or generate drafts from a brief on the calendar.'
            }
          />
        ) : (
          <PostsTable
            slug={slug}
            rows={data.map((p) => ({
              id: p.id,
              title: p.title,
              caption: p.caption,
              status: p.status,
              channels: p.channels,
              scheduledAt: p.scheduled_at,
              updatedAt: p.updated_at,
              brandName: p.brands?.name ?? '',
              brandColor: p.brands?.color ?? '#999999',
              aiGenerated: p.ai_generated,
            }))}
          />
        )}
      </Card>
    </div>
  )
}
