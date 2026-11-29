import type { PlanTier } from '@/lib/supabase/types'

/** Marketing copy per plan. Numeric limits live in the `plan_limits` table. */
export const PLAN_DETAILS: Record<
  PlanTier,
  { name: string; tagline: string; highlights: string[]; cta: string }
> = {
  free: {
    name: 'Free',
    tagline: 'Plan and approve for one client.',
    highlights: [
      '1 client brand',
      '30 scheduled posts / month',
      'Client approval portal',
      'Content calendar & previews',
      '20 AI generations / month',
    ],
    cta: 'Start free',
  },
  pro: {
    name: 'Pro',
    tagline: 'For freelancers and small studios.',
    highlights: [
      '5 client brands',
      '500 scheduled posts / month',
      'Your agency name & colour on the portal',
      '500 AI generations / month',
      '3 team members',
    ],
    cta: 'Start Pro',
  },
  business: {
    name: 'Business',
    tagline: 'For agencies with a review process.',
    highlights: [
      '25 client brands',
      'Unlimited scheduled posts',
      'Internal sign-off before clients see posts',
      '3,000 AI generations / month',
      '10 team members',
    ],
    cta: 'Start Business',
  },
}

export function formatLimit(value: number | null, unit = ''): string {
  if (value === null) return 'Unlimited'
  return `${value.toLocaleString('en-US')}${unit ? ` ${unit}` : ''}`
}
