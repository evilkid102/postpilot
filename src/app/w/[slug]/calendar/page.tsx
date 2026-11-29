import type { Metadata } from 'next'
import Link from 'next/link'
import { PageHeader } from '@/components/app/page-header'
import { BrandDot } from '@/components/posts/post-bits'
import { getWorkspaceContext } from '@/lib/auth/dal'
import {
  getBrands,
  getPostsInRange,
  getUnscheduledPosts,
  isUuid,
  type PostWithBrand,
} from '@/lib/data/posts'
import { features } from '@/lib/env'
import { monthParam, parseMonthParam } from '@/lib/posts/calendar'
import { cn } from '@/lib/utils'
import { BriefDialog } from './brief-dialog'
import { CalendarView, NewPostButton, type CalendarPost } from './calendar-view'

export const metadata: Metadata = { title: 'Calendar' }

const DAY_MS = 86_400_000

function toCalendar(p: PostWithBrand): CalendarPost {
  return {
    id: p.id,
    title: p.title,
    status: p.status,
    channels: p.channels,
    scheduledAt: p.scheduled_at,
    brandName: p.brands?.name ?? '',
    brandColor: p.brands?.color ?? '#999999',
  }
}

export default async function CalendarPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ month?: string; brand?: string; brief?: string }>
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams])
  const ctx = await getWorkspaceContext(slug)
  const brands = await getBrands(ctx.workspace.id)
  const brandId = isUuid(sp.brand) && brands.some((b) => b.id === sp.brand) ? sp.brand : null
  const anchor = parseMonthParam(sp.month)
  // Generous UTC window around the grid; the browser buckets posts into its own local days.
  const monthStartUtc = Date.UTC(anchor.getFullYear(), anchor.getMonth(), 1)
  const range = {
    from: new Date(monthStartUtc - 8 * DAY_MS),
    to: new Date(monthStartUtc + 45 * DAY_MS),
  }
  const [posts, unscheduled] = await Promise.all([
    getPostsInRange(ctx.workspace.id, range, brandId),
    getUnscheduledPosts(ctx.workspace.id, brandId),
  ])
  const activeBrand = brands.find((b) => b.id === brandId)
  const chip = (id: string | null, label: React.ReactNode, isActive: boolean) => (
    <Link
      key={id ?? 'all'}
      href={`/w/${slug}/calendar?month=${monthParam(anchor)}${id ? `&brand=${id}` : ''}`}
      aria-current={isActive ? 'true' : undefined}
      className={cn(
        'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition-colors',
        isActive
          ? 'border-foreground bg-foreground text-background'
          : 'border-border bg-surface text-muted-foreground hover:text-foreground',
      )}
    >
      {label}
    </Link>
  )

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title={activeBrand ? `${activeBrand.name} calendar` : 'Content calendar'}
        description="Everything scheduled across your clients. Colour bars show where each post is in approval."
        actions={
          <>
            <BriefDialog
              slug={slug}
              brands={brands.map((b) => ({
                id: b.id,
                name: b.name,
                color: b.color,
                defaultChannels: b.default_channels,
              }))}
              defaultBrandId={brandId}
              aiMode={features.ai ? 'live' : 'demo'}
              openInitially={sp.brief === '1'}
            />
            <NewPostButton slug={slug} brand={brandId} />
          </>
        }
      />
      {brands.length > 1 && (
        <nav aria-label="Filter by client" className="mb-5 flex flex-wrap gap-2">
          {chip(null, 'All clients', !brandId)}
          {brands.map((b) =>
            chip(
              b.id,
              <>
                <BrandDot color={b.color} /> {b.name}
              </>,
              b.id === brandId,
            ),
          )}
        </nav>
      )}
      <CalendarView
        key={`${monthParam(anchor)}-${brandId ?? 'all'}`}
        slug={slug}
        month={monthParam(anchor)}
        brandParam={brandId}
        posts={posts.map(toCalendar)}
        unscheduled={unscheduled.map(toCalendar)}
      />
      <ul
        className="text-muted-foreground mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[12px]"
        aria-label="Status legend"
      >
        {[
          ['bg-zinc-300', 'Draft'],
          ['bg-violet-500', 'Internal review'],
          ['bg-sky-500', 'With client'],
          ['bg-amber-500', 'Changes requested'],
          ['bg-emerald-500', 'Approved'],
          ['bg-zinc-400', 'Published'],
        ].map(([color, label]) => (
          <li key={label} className="flex items-center gap-1.5">
            <span className={cn('h-3 w-1 rounded-full', color)} aria-hidden /> {label}
          </li>
        ))}
      </ul>
    </div>
  )
}
