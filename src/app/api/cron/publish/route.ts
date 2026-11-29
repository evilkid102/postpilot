import { timingSafeEqual } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { features } from '@/lib/env'
import { runPublishWorker } from '@/lib/publishing/worker'
import { optionalEnv } from '@/lib/shared'
import { createAdminClient } from '@/lib/supabase/admin'

/**
 * One pass of the publishing queue. Call every few minutes with `Authorization: Bearer $CRON_SECRET`
 * (Vercel Cron on Pro, the included GitHub Actions schedule, or any external scheduler).
 * Safe to call concurrently: jobs are claimed with row locks.
 */
export async function GET(request: NextRequest) {
  const secret = optionalEnv('CRON_SECRET')
  if (!secret || !features.publishing)
    return NextResponse.json({ error: 'Not configured' }, { status: 501 })
  if (!isAuthorised(request.headers.get('authorization'), secret))
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const summary = await runPublishWorker(createAdminClient())
    return NextResponse.json({ ok: true, ...summary, ranAt: new Date().toISOString() })
  } catch (err) {
    console.error('[cron.publish]', err instanceof Error ? err.message : 'unknown error')
    return NextResponse.json({ error: 'Worker failed' }, { status: 500 })
  }
}

function isAuthorised(header: string | null, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`)
  const actual = Buffer.from(header ?? '')
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}
