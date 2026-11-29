import { Building2 } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { PageHeader } from '@/components/app/page-header'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/misc'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { can, isBlockedInDemo } from '@/lib/auth/permissions'
import { formatLimit } from '@/lib/plans'
import { createClient } from '@/lib/supabase/server'
import { ArchiveToggle, EntityDialog } from './entity-controls'

export const metadata: Metadata = { title: 'Clients' }

export default async function ClientsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ new?: string }>
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams])
  const ctx = await getWorkspaceContext(slug)
  const supabase = await createClient()
  const { data: entities, error } = await supabase
    .from('entities')
    .select('*')
    .eq('workspace_id', ctx.workspace.id)
    .order('is_archived')
    .order('name')
  if (error) throw error
  const canManage =
    can(ctx.role, 'entities.manage') &&
    !(ctx.workspace.is_demo && isBlockedInDemo('entities.manage'))
  const active = entities.filter((e) => !e.is_archived).length

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Clients"
        description={`${active} of ${formatLimit(ctx.limits.entities)} active clients on the ${ctx.workspace.plan} plan. Each client has its own invoices, bank lines, currency and matching rules.`}
        actions={
          canManage ? <EntityDialog slug={slug} openInitially={sp.new === '1'} /> : undefined
        }
      />
      {ctx.workspace.is_demo && (
        <p className="border-border bg-surface-muted text-muted-foreground mb-4 rounded-md border px-3 py-2 text-[13px]">
          Client settings are read-only in the shared demo.
        </p>
      )}
      {entities.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Building2 />}
            title="No clients yet"
            description="Add the first set of books you reconcile."
            action={canManage ? <EntityDialog slug={slug} /> : undefined}
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-border divide-y">
            {entities.map((e) => (
              <li key={e.id} className={e.is_archived ? 'opacity-60' : undefined}>
                <div className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/w/${slug}/c/${e.id}/reconcile`}
                      className="text-[14px] font-medium hover:underline"
                    >
                      {e.name}
                    </Link>
                    <p className="text-muted-foreground text-[12.5px]">
                      Tolerance {(e.amount_tolerance_minor / 100).toFixed(2)} {e.currency}
                      {Number(e.amount_tolerance_pct) > 0 &&
                        ` or ${(Number(e.amount_tolerance_pct) * 100).toFixed(2)}%`}{' '}
                      · payments {e.days_before_invoice}d before invoice to {e.days_after_due}d
                      after due
                    </p>
                  </div>
                  <Badge className="money">{e.currency}</Badge>
                  {e.is_archived && <Badge>Archived</Badge>}
                  {canManage && (
                    <>
                      <EntityDialog
                        slug={slug}
                        entity={{
                          id: e.id,
                          values: {
                            name: e.name,
                            currency: e.currency,
                            amountTolerance: e.amount_tolerance_minor / 100,
                            amountTolerancePct: Number(e.amount_tolerance_pct) * 100,
                            daysBeforeInvoice: e.days_before_invoice,
                            daysAfterDue: e.days_after_due,
                          },
                        }}
                      />
                      <ArchiveToggle
                        slug={slug}
                        entityId={e.id}
                        name={e.name}
                        isArchived={e.is_archived}
                      />
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
