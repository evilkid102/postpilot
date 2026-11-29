import { optionalEnv, requireEnv } from '@/lib/shared'

/**
 * Central, typed access to configuration. Public values are inlined by Next at build time, so they
 * must be referenced as literal `process.env.NEXT_PUBLIC_*` expressions.
 */
export const publicEnv = {
  appUrl: process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  supabasePublishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '',
}

export function assertPublicSupabaseEnv(): { url: string; key: string } {
  if (!publicEnv.supabaseUrl || !publicEnv.supabasePublishableKey) {
    throw new Error(
      'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (see .env.example).',
    )
  }
  return { url: publicEnv.supabaseUrl, key: publicEnv.supabasePublishableKey }
}

/** Server-only feature flags derived from which integrations have credentials. */
export const features = {
  get ai() {
    return Boolean(optionalEnv('ANTHROPIC_API_KEY'))
  },
  get email() {
    return Boolean(optionalEnv('RESEND_API_KEY') && optionalEnv('EMAIL_FROM'))
  },
  get billing() {
    return Boolean(
      optionalEnv('STRIPE_SECRET_KEY') &&
      optionalEnv('STRIPE_WEBHOOK_SECRET') &&
      optionalEnv('STRIPE_PRICE_PRO') &&
      optionalEnv('STRIPE_PRICE_BUSINESS'),
    )
  },
  /** Webhook publishing needs a key to encrypt destination signing secrets. */
  get publishing() {
    return Boolean(optionalEnv('CONNECTIONS_ENCRYPTION_KEY'))
  },
  get demo() {
    return Boolean(optionalEnv('DEMO_USER_EMAIL') && optionalEnv('DEMO_USER_PASSWORD'))
  },
}

export function serverSecret(name: 'SUPABASE_SECRET_KEY' | 'CRON_SECRET'): string {
  return requireEnv(name)
}
