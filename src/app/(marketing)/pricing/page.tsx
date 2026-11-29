import { Reveal } from '@/components/motion'
import type { Metadata } from 'next'
import Link from 'next/link'
import { PlanGrid } from '@/components/pricing/plan-grid'
import { Button } from '@/components/ui/button'
import { PLAN_DETAILS } from '@/lib/plans'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'Priced per firm, by number of clients. Start free with one set of books.',
  alternates: { canonical: '/pricing' },
}

export default async function PricingPage() {
  const supabase = await createClient()
  const { data: plans } = await supabase.from('plan_limits').select('*')

  return (
    <section className="mx-auto max-w-6xl px-6 py-20">
      <Reveal className="mx-auto max-w-2xl text-center">
        <h1 className="text-[44px] leading-tight font-semibold tracking-tight md:text-[56px]">
          Priced by clients, not seats.
        </h1>
        <p className="text-muted-foreground mt-4 text-[16px]">
          Every plan includes the matching engine, exception queue and CSV exports. Paid plans add
          more clients, AI extraction and PDF reports.
        </p>
      </Reveal>
      <Reveal delay={0.1} className="mt-14">
        <PlanGrid
          plans={plans ?? []}
          renderAction={(plan) => (
            <Button asChild className="w-full" variant={plan === 'pro' ? 'primary' : 'secondary'}>
              <Link href={`/signup${plan === 'free' ? '' : `?plan=${plan}`}`}>
                {PLAN_DETAILS[plan].cta}
              </Link>
            </Button>
          )}
        />
      </Reveal>
      <p className="text-muted-foreground mt-8 text-center text-[13px]">
        Prices in USD. Upgrade, downgrade or cancel anytime from your workspace settings.
      </p>
    </section>
  )
}
