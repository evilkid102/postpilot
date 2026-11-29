import { BarChart3 } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { PageHeader } from '@/components/app/page-header'
import { ChannelBars, MetricAreaChart } from '@/components/charts/charts'
import { KpiCard } from '@/components/charts/kpi-card'
import { RangeFilter } from '@/components/charts/range-filter'
import { BrandDot } from '@/components/posts/post-bits'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/misc'
import { engagementRate } from '@/lib/analytics/import'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { getMetrics } from '@/lib/data/overview'
import { getBrands, isUuid } from '@/lib/data/posts'
import { CHANNELS } from '@/lib/posts/channels'
import { cn } from '@/lib/utils'
import { ImportDialog } from './import-dialog'

export const metadata: Metadata = { title: 'Analytics' }

const pct = (r: number | null) => (r === null ? '–' : `${(r * 100).toFixed(1)}%`)

export default async function AnalyticsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ brand?: string; range?: string }>
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams])
  const ctx = await getWorkspaceContext(slug)
  const brands = await getBrands(ctx.workspace.id)
  const brandId = isUuid(sp.brand) && brands.some((b) => b.id === sp.brand) ? sp.brand : null
  const range = sp.range === '7' ? 7 : sp.range === '90' ? 90 : 30
  const metrics = await getMetrics(ctx.workspace.id, brandId, range)
  const totals = metrics.daily.reduce(
    (t, d) => ({
      impressions: t.impressions + d.impressions,
      engagements: t.engagements + d.engagements,
      clicks: t.clicks + d.clicks,
    }),
    { impressions: 0, engagements: 0, clicks: 0 },
  )
  const hasData = totals.impressions + totals.engagements + totals.clicks > 0
  const brandName = new Map(brands.map((b) => [b.id, b]))

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Analytics"
        description="Imported from each network’s CSV export. PostPilot doesn’t pull metrics from networks directly."
        actions={
          <>
            <RangeFilter value={range} />
            <ImportDialog
              slug={slug}
              brands={brands.map((b) => ({ id: b.id, name: b.name, color: b.color }))}
            />
          </>
        }
      />
      {brands.length > 1 && (
        <nav aria-label="Filter by client" className="mb-5 flex flex-wrap gap-2">
          {[null, ...brands].map((b) => (
            <Link
              key={b?.id ?? 'all'}
              href={`/w/${slug}/analytics?range=${range}${b ? `&brand=${b.id}` : ''}`}
              aria-current={(b?.id ?? null) === brandId ? 'true' : undefined}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12.5px] font-medium transition-colors',
                (b?.id ?? null) === brandId
                  ? 'border-foreground bg-foreground text-background'
                  : 'border-border bg-surface text-muted-foreground hover:text-foreground',
              )}
            >
              {b && <BrandDot color={b.color} />} {b?.name ?? 'All clients'}
            </Link>
          ))}
        </nav>
      )}

      {!hasData ? (
        <Card>
          <EmptyState
            icon={<BarChart3 />}
            title="No analytics for this period"
            description="Export post metrics from Instagram, LinkedIn, Facebook, TikTok or X as CSV and import them here. Posts are matched by their live URL."
          />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard label="Impressions" value={totals.impressions} />
            <KpiCard label="Engagements" value={totals.engagements} />
            <KpiCard
              label="Engagement rate"
              value={(engagementRate(totals.engagements, totals.impressions) ?? 0) * 100}
              kind="decimal"
              hint="Engagements ÷ impressions, as a percentage."
            />
            <KpiCard label="Link clicks" value={totals.clicks} />
          </div>
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <Card>
              <CardHeader>
                <CardTitle>Impressions per day</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <MetricAreaChart data={metrics.daily} dataKey="impressions" label="Impressions" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Engagements by channel</CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <ChannelBars
                  data={metrics.byChannel.map((c) => ({
                    label: CHANNELS[c.channel].label,
                    value: c.engagements,
                    rate: `${pct(engagementRate(c.engagements, c.impressions))} rate`,
                  }))}
                />
              </CardContent>
            </Card>
          </div>
          <Card className="mt-6 overflow-hidden">
            <CardHeader>
              <CardTitle>Top posts</CardTitle>
            </CardHeader>
            {metrics.top.length === 0 ? (
              <p className="text-muted-foreground px-5 pb-5 text-sm">
                Imported rows didn’t match any post. Add the live link when marking a post published
                so imports can match it.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead className="bg-surface-muted/50 text-muted-foreground text-[12px]">
                    <tr>
                      {['Post', 'Impressions', 'Engagements', 'Rate', 'Clicks'].map((h) => (
                        <th
                          key={h}
                          scope="col"
                          className={cn(
                            'px-4 py-2 font-medium',
                            h === 'Post' ? 'text-left' : 'text-right',
                          )}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-border divide-y">
                    {metrics.top.map((t) => (
                      <tr key={t.postId}>
                        <td className="px-4 py-2.5">
                          <Link
                            href={`/w/${slug}/posts/${t.postId}`}
                            className="flex items-center gap-2 font-medium hover:underline"
                          >
                            <BrandDot color={brandName.get(t.brandId)?.color ?? '#999'} /> {t.title}
                          </Link>
                        </td>
                        <td className="tabular px-4 py-2.5 text-right">
                          {t.impressions.toLocaleString('en-US')}
                        </td>
                        <td className="tabular px-4 py-2.5 text-right">
                          {t.engagements.toLocaleString('en-US')}
                        </td>
                        <td className="tabular px-4 py-2.5 text-right">
                          {pct(engagementRate(t.engagements, t.impressions))}
                        </td>
                        <td className="tabular px-4 py-2.5 text-right">
                          {t.clicks.toLocaleString('en-US')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  )
}
