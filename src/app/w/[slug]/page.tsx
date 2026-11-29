import { Stagger, StaggerItem } from '@/components/motion'
import { ArrowRight, Building2 } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { KpiCard } from '@/components/charts/kpi-card'
import { TrendChart } from '@/components/charts/trend-chart'
import { Money, ProgressRing } from '@/components/recon/display'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/misc'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { can } from '@/lib/auth/permissions'
import { completionPercent, getOverview, getTrend } from '@/lib/data/overview'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = { title: 'Overview' }

export default async function OverviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const ctx = await getWorkspaceContext(slug)
  const supabase = await createClient()
  const { data: entities } = await supabase
    .from('entities')
    .select('id, name, currency')
    .eq('workspace_id', ctx.workspace.id)
    .eq('is_archived', false)
    .order('name')

  if (!entities?.length) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <Card>
          <EmptyState
            icon={<Building2 />}
            title="Add your first client"
            description="Each client has its own invoices, bank transactions and currency. Add one to start reconciling."
            action={
              can(ctx.role, 'entities.manage') ? (
                <Button asChild>
                  <Link href={`/w/${slug}/clients?new=1`}>Add client</Link>
                </Button>
              ) : undefined
            }
          />
        </Card>
      </div>
    )
  }

  const [firm, trend, perClient] = await Promise.all([
    getOverview(ctx.workspace.id),
    getTrend(ctx.workspace.id),
    Promise.all(
      entities.map(async (e) => ({ ...e, overview: await getOverview(ctx.workspace.id, e.id) })),
    ),
  ])
  const firstName = ctx.user.fullName.split(' ')[0]

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 md:px-8 md:py-8">
      <div className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight">
          {firstName ? `Welcome back, ${firstName}` : 'Overview'}
        </h1>
        <p className="text-muted-foreground mt-1 text-sm">
          {firm.open_exceptions > 0 || firm.pending_suggestions > 0
            ? `${firm.pending_suggestions} suggested matches and ${firm.open_exceptions} exceptions across ${entities.length} client${entities.length === 1 ? '' : 's'} need review.`
            : firm.transactions_unmatched > 0
              ? `${firm.transactions_unmatched} bank lines are waiting. Open a client and run reconciliation.`
              : 'Everything is reconciled. Import new bank lines when they arrive.'}
        </p>
      </div>

      <Stagger className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StaggerItem>
          <KpiCard
            label="Reconciliation completion"
            kind="percent"
            value={completionPercent(firm)}
            footer={`${firm.transactions_matched} of ${firm.transactions_total - firm.transactions_ignored} bank lines`}
          />
        </StaggerItem>
        <StaggerItem>
          <KpiCard
            label="Suggested matches"
            value={firm.pending_suggestions}
            footer="Waiting for review"
          />
        </StaggerItem>
        <StaggerItem>
          <KpiCard
            label="Open exceptions"
            value={firm.open_exceptions}
            footer={`${firm.open_high} high · ${firm.duplicates} duplicates · ${firm.discrepancies} discrepancies`}
          />
        </StaggerItem>
        <StaggerItem>
          <KpiCard
            label="Invoices processed"
            value={firm.invoices_total}
            footer={`${firm.invoices_paid} paid · ${firm.invoices_partial} partial · ${firm.invoices_unpaid} unpaid`}
          />
        </StaggerItem>
      </Stagger>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Monthly progress</CardTitle>
              <CardDescription>Bank lines by transaction month</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <TrendChart data={trend} />
          </CardContent>
        </Card>
        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle>Clients</CardTitle>
            <Link
              href={`/w/${slug}/clients`}
              className="text-muted-foreground hover:text-foreground text-[13px]"
            >
              Manage →
            </Link>
          </CardHeader>
          <ul className="divide-border border-border divide-y border-t">
            {perClient.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/w/${slug}/c/${c.id}/reconcile`}
                  className="hover:bg-surface-muted/50 group flex items-center gap-4 px-5 py-3.5 transition-colors"
                >
                  <ProgressRing percent={completionPercent(c.overview)} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium">{c.name}</span>
                    <span className="text-muted-foreground block text-[12.5px]">
                      {c.overview.pending_suggestions} suggestions · {c.overview.open_exceptions}{' '}
                      exceptions · {c.overview.transactions_unmatched} unmatched lines
                    </span>
                  </span>
                  <span className="hidden text-right sm:block">
                    <Money
                      minor={c.overview.outstanding_minor}
                      currency={c.currency}
                      className="block text-[13.5px] font-medium"
                    />
                    <span className="text-muted-foreground text-[11.5px]">outstanding</span>
                  </span>
                  <ArrowRight className="text-muted-foreground size-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
