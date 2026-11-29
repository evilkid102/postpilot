export type PlanTier = 'free' | 'pro' | 'business'

export const PLAN_TIERS: readonly PlanTier[] = ['free', 'pro', 'business'] as const

/** `null` means unlimited. */
export type Limit = number | null

export interface LimitCheck {
  allowed: boolean
  used: number
  limit: Limit
  remaining: number | null
  /** 0–1, or null when unlimited. Useful for usage meters and "nearly full" prompts. */
  ratio: number | null
}

export function checkLimit(used: number, limit: Limit, increment = 1): LimitCheck {
  if (limit === null) return { allowed: true, used, limit, remaining: null, ratio: null }
  const remaining = Math.max(0, limit - used)
  return {
    allowed: used + increment <= limit,
    used,
    limit,
    remaining,
    ratio: limit === 0 ? 1 : Math.min(1, used / limit),
  }
}

/** True if `tier` is at least `required` (free < pro < business). */
export function tierAtLeast(tier: PlanTier, required: PlanTier): boolean {
  return PLAN_TIERS.indexOf(tier) >= PLAN_TIERS.indexOf(required)
}

export function isPlanTier(value: unknown): value is PlanTier {
  return typeof value === 'string' && (PLAN_TIERS as readonly string[]).includes(value)
}
