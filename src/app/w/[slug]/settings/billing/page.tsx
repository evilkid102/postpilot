import { checkLimit } from '@/lib/shared'
import { Info } from 'lucide-react'
import type { Metadata } from 'next'
import { PlanGrid } from '@/components/pricing/plan-grid'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { can } from '@/lib/auth/permissions'
import { features } from '@/lib/env'
import { formatLimit } from '@/lib/plans'
import { createClient } from '@/lib/supabase/server'
import { CheckoutNotice, ManageBillingButton, PlanButton } from './billing-controls'

export const metadata: Metadata = { title: 'Plan & billing' }

export default async function BillingPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ checkout?: string }>
}) {
  const [{ slug }, { checkout }] = await Promise.all([params, searchParams])
  const ctx = await getWorkspaceContext(slug)
  const supabase = await createClient()
  const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1))
    .toISOString()
    .slice(0, 10)

  const monthStartIso = `${monthStart}T00:00:00Z`
  const [yy, mm] = monthStart.split('-').map(Number) as [number, number]
  const nextMonthStartIso = new Date(Date.UTC(yy, mm, 1)).toISOString()
  const [
    { data: plans },
    { data: subscription },
    { count: postsThisMonth },
    { data: usage },
    { count: seats },
    { count: clients },
  ] = await Promise.all([
    supabase.from('plan_limits').select('*'),
    supabase
      .from('subscriptions')
      .select('status, current_period_end, cancel_at_period_end, stripe_customer_id')
      .eq('workspace_id', ctx.workspace.id)
      .maybeSingle(),
    supabase
      .from('posts')
      .select('id', { count: 'exact', head: true })
      .eq('workspace_id', ctx.workspace.id)
      .gte('scheduled_at', monthStartIso)
      .lt('scheduled_at', nextMonthStartIso),
    supabase
      .from('usage_counters')
      .select('ai_generations')
      .eq('workspace_id', ctx.workspace.id)
      .eq('period', monthStart)
      .maybeSingle(),
    supabase
      .from('memberships')
      .select('user_id', { count: 'exact', head: true })
      .eq('workspace_id', ctx.workspace.id),
    supabase
      .from('brands')
      .select('id', { count: 'exact', head: true })
      .eq('workspace_id', ctx.workspace.id)
      .eq('is_archived', false),
  ])

  const canManage = can(ctx.role, 'billing.manage') && !ctx.workspace.is_demo
  const meters = [
    { label: 'Seats', used: seats ?? 0, limit: ctx.limits.seats },
    { label: 'Active client brands', used: clients ?? 0, limit: ctx.limits.brands },
    {
      label: 'Posts scheduled this month',
      used: postsThisMonth ?? 0,
      limit: ctx.limits.scheduled_posts_per_month,
    },
    {
      label: 'AI generations this month',
      used: usage?.ai_generations ?? 0,
      limit: ctx.limits.ai_generations_per_month,
    },
  ]

  return (
    <div className="space-y-6">
      <CheckoutNotice status={checkout} />
      {!features.billing && (
        <div className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-[13px] text-amber-900 dark:border-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          <Info className="mt-0.5 size-4 shrink-0" />
          <p>
            <strong className="font-medium">Payments aren’t enabled on this deployment.</strong>{' '}
            Upgrades are unavailable until Stripe keys are configured. A platform admin can still
            change a workspace’s plan from the admin console.
          </p>
        </div>
      )}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Usage</CardTitle>
            <CardDescription>
              You’re on the{' '}
              <span className="text-foreground font-medium capitalize">
                {ctx.workspace.is_demo ? 'demo (Business)' : ctx.workspace.plan}
              </span>{' '}
              plan
              {subscription?.current_period_end &&
                ` · renews ${new Date(subscription.current_period_end).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`}
              {subscription?.cancel_at_period_end && ' · cancels at period end'}
              {subscription?.status === 'past_due' && ' · payment past due'}
            </CardDescription>
          </div>
          {canManage && subscription?.stripe_customer_id && features.billing && (
            <ManageBillingButton slug={slug} />
          )}
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          {meters.map((m) => {
            const check = checkLimit(m.used, m.limit, 0)
            const pct = check.ratio === null ? 0 : Math.round(check.ratio * 100)
            const isNearCap = pct >= 80
            return (
              <div key={m.label}>
                <div className="flex justify-between text-[13px]">
                  <span>{m.label}</span>
                  <span className="tabular text-muted-foreground">
                    {m.used.toLocaleString()} / {formatLimit(m.limit)}
                  </span>
                </div>
                <div
                  className="bg-surface-muted mt-1.5 h-1.5 overflow-hidden rounded-full"
                  role="progressbar"
                  aria-label={m.label}
                  aria-valuenow={m.used}
                  aria-valuemax={m.limit ?? undefined}
                >
                  <div
                    className={`h-full rounded-full transition-[width] duration-700 ${isNearCap ? 'bg-red-500' : 'bg-accent'}`}
                    style={{ width: `${m.limit === null ? 4 : Math.max(2, pct)}%` }}
                  />
                </div>
                {isNearCap && (
                  <p className="mt-1 text-[12px] text-red-600 dark:text-red-400">
                    {pct >= 100 ? 'Limit reached.' : 'Approaching your limit.'} Upgrade for more.
                  </p>
                )}
              </div>
            )
          })}
        </CardContent>
      </Card>

      <PlanGrid
        plans={plans ?? []}
        currentPlan={ctx.workspace.plan}
        renderAction={(plan) => (
          <PlanButton
            slug={slug}
            plan={plan}
            currentPlan={ctx.workspace.plan}
            canManage={canManage}
            isBillingEnabled={features.billing}
            hasSubscription={Boolean(subscription?.stripe_customer_id)}
          />
        )}
      />
    </div>
  )
}
