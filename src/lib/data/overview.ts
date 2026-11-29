import 'server-only'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const overviewSchema = z.object({
  invoices_total: z.number(),
  invoices_paid: z.number(),
  invoices_partial: z.number(),
  invoices_unpaid: z.number(),
  outstanding_minor: z.number(),
  transactions_total: z.number(),
  transactions_matched: z.number(),
  transactions_unmatched: z.number(),
  transactions_ignored: z.number(),
  pending_suggestions: z.number(),
  open_exceptions: z.number(),
  open_high: z.number(),
  discrepancies: z.number(),
  duplicates: z.number(),
  missing_invoices: z.number(),
})
export type ReconOverview = z.infer<typeof overviewSchema>

export async function getOverview(
  workspaceId: string,
  entityId: string | null = null,
): Promise<ReconOverview> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('recon_overview', {
    ws: workspaceId,
    p_entity: entityId ?? undefined,
  })
  if (error) throw error
  return overviewSchema.parse(data)
}

export async function getTrend(workspaceId: string, entityId: string | null = null, months = 6) {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('recon_monthly_trend', {
    ws: workspaceId,
    p_entity: entityId ?? undefined,
    p_months: months,
  })
  if (error) throw error
  return data.map((d) => ({
    month: d.month,
    invoices: Number(d.invoices),
    matched: Number(d.matched_transactions),
    unmatched: Number(d.unmatched_transactions),
  }))
}

export function completionPercent(
  o: Pick<ReconOverview, 'transactions_total' | 'transactions_matched' | 'transactions_ignored'>,
): number {
  const relevant = o.transactions_total - o.transactions_ignored
  return relevant > 0 ? Math.round((o.transactions_matched / relevant) * 100) : 0
}
