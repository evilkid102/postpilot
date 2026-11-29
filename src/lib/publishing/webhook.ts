import { createHmac, timingSafeEqual } from 'node:crypto'
import type { PostChannel } from '@/lib/supabase/types'

export const SIGNATURE_HEADER = 'X-PostPilot-Signature'
export const SIGNATURE_TOLERANCE_SECONDS = 300
const DELIVERY_TIMEOUT_MS = 10_000

export interface PublishPayload {
  event: 'post.publish'
  delivery_id: string
  attempt: number
  post: {
    id: string
    revision: number
    title: string
    caption: string
    channels: PostChannel[]
    scheduled_at: string | null
    media: { url: string; expires_at: string }[]
    approved_by: string | null
    approved_at: string | null
  }
  brand: { id: string; name: string }
}

/** Stripe-style signature: `t=<unix>,v1=<hex hmac_sha256(secret, "<t>.<body>")>`. */
export function signPayload(secret: string, body: string, timestamp: number): string {
  const mac = createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')
  return `t=${timestamp},v1=${mac}`
}

/** Reference verifier for receivers (also used in tests). */
export function verifySignature(
  secret: string,
  body: string,
  header: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  const parts = Object.fromEntries(
    header.split(',').map((kv) => kv.split('=') as [string, string]),
  ) as Record<string, string | undefined>
  const t = Number(parts.t)
  if (!Number.isFinite(t) || !parts.v1) return false
  if (Math.abs(nowSeconds - t) > SIGNATURE_TOLERANCE_SECONDS) return false
  const expected = Buffer.from(signPayload(secret, body, t).split('v1=')[1]!, 'hex')
  const given = Buffer.from(parts.v1, 'hex')
  return expected.length === given.length && timingSafeEqual(expected, given)
}

export type DeliveryOutcome =
  | { ok: true; status: number }
  | { ok: false; status: number | null; error: string; retryable: boolean }

/** 408/425/429 and 5xx are worth retrying; other 4xx mean the receiver rejected the payload. */
export function classifyStatus(status: number): DeliveryOutcome {
  if (status >= 200 && status < 300) return { ok: true, status }
  const retryable = status >= 500 || status === 408 || status === 425 || status === 429
  return { ok: false, status, retryable, error: `Receiver responded with HTTP ${status}.` }
}

export async function deliverWebhook(
  url: URL,
  secret: string,
  payload: PublishPayload,
  fetchImpl: typeof fetch = fetch,
): Promise<DeliveryOutcome> {
  const body = JSON.stringify(payload)
  const timestamp = Math.floor(Date.now() / 1000)
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      redirect: 'manual',
      signal: AbortSignal.timeout(DELIVERY_TIMEOUT_MS),
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'PostPilot-Webhooks/1.0',
        'Idempotency-Key': payload.delivery_id,
        [SIGNATURE_HEADER]: signPayload(secret, body, timestamp),
      },
      body,
    })
    await res.body?.cancel().catch(() => undefined)
    return classifyStatus(res.status)
  } catch (err) {
    const timedOut = err instanceof DOMException && err.name === 'TimeoutError'
    return {
      ok: false,
      status: null,
      retryable: true,
      error: timedOut
        ? 'The receiver did not respond within 10 seconds.'
        : 'Could not reach the receiver.',
    }
  }
}
