# Integrations

| Integration                                          | Status                                                                     | Tested how                                                                                           |
| ---------------------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Signed webhook publishing                            | ✅ Working                                                                 | Integration tests deliver to a real local HTTP server (signature, retries, dead-letter, idempotency) |
| Anthropic (Claude) drafting                          | ✅ Implemented, ⚠️ not exercised against the live API in this repo's tests | Demo AI path covered by unit and E2E tests; live path needs `ANTHROPIC_API_KEY`                      |
| Stripe billing                                       | ✅ Implemented, ⚠️ untested end to end without keys                        | Follow the Stripe checklist in `docs/deployment.md` in test mode                                     |
| Resend (invitation email)                            | ✅ Implemented, optional                                                   | Falls back to a copyable invite link                                                                 |
| Instagram / Facebook / LinkedIn / TikTok / X posting | ❌ Not implemented: "Requires platform approval" in the UI                 | —                                                                                                    |

## Webhook publishing

When an approved post reaches its scheduled time (or someone presses **Publish now**), PostPilot
sends:

```http
POST <your URL>
Content-Type: application/json
User-Agent: PostPilot-Webhooks/1.0
Idempotency-Key: <delivery_id>
X-PostPilot-Signature: t=1764400000,v1=5c1f…
```

```json
{
  "event": "post.publish",
  "delivery_id": "6f0c…",
  "attempt": 1,
  "post": {
    "id": "…",
    "revision": 3,
    "title": "Autumn menu launch",
    "caption": "Our autumn menu lands Thursday…",
    "channels": ["instagram", "facebook"],
    "scheduled_at": "2026-12-03T09:00:00Z",
    "media": [{ "url": "https://…signed…", "expires_at": "2026-12-04T09:00:05Z" }],
    "approved_by": "Maya Chen",
    "approved_at": "2026-12-01T22:14:00Z"
  },
  "brand": { "id": "…", "name": "Blue Fern Café" }
}
```

**Test pings** use `"event": "ping"` and a `delivery_id` starting with `test_`.

### Verifying the signature

`v1` is `HMAC-SHA256(secret, "<t>.<raw body>")` in hex. Reject anything older than 5 minutes.

```ts
import { createHmac, timingSafeEqual } from 'node:crypto'

export function verify(secret: string, rawBody: string, header: string): boolean {
  const parts = Object.fromEntries(header.split(',').map((kv) => kv.split('=')))
  const t = Number(parts.t)
  if (!t || Math.abs(Date.now() / 1000 - t) > 300) return false
  const expected = createHmac('sha256', secret).update(`${t}.${rawBody}`).digest()
  const given = Buffer.from(parts.v1 ?? '', 'hex')
  return given.length === expected.length && timingSafeEqual(expected, given)
}
```

### Delivery semantics

- **Success**: any 2xx. The post becomes _Published_.
- **Retried**: network errors, timeouts (10 s), 408, 425, 429 and 5xx, after 1, 5 and 25 minutes.
- **Not retried**: other 4xx (the receiver rejected the payload) or a post edited or withdrawn
  before delivery. The job is marked failed and shown on the post and the Publishing page; a
  person can retry once.
- **At-least-once**: a retry after a timeout can arrive twice. Deduplicate on `Idempotency-Key`
  (it's the same for every attempt of a delivery).
- Media URLs are signed for 24 hours. Download them in your automation if you need them longer.

### Recipes

- **Zapier**: _Webhooks by Zapier → Catch Hook_ → paste the URL into PostPilot → add a _Code_ step
  to verify the signature (optional but recommended) → _Buffer / Facebook Pages / LinkedIn_ action.
- **Make**: _Custom webhook_ → paste URL → router by `post.channels` → network modules.
- **n8n**: _Webhook_ node (POST, raw body) → _Code_ node with the verifier above → network nodes.

## AI drafting

`src/lib/ai/anthropic.ts` uses the Anthropic SDK with structured output (Zod schema) for
"brief → drafts", and plain text for rewrites. The default model is `claude-opus-5-5`. Override it
with `ANTHROPIC_MODEL` (e.g. a Haiku model for lower cost). Output is clamped (count, length, time
window) and always saved as drafts. Usage is metered per workspace per month (`consume_ai_generation`)
and rate-limited per user. Without a key, `src/lib/ai/demo.ts` produces deterministic drafts and the
UI labels them "Demo AI".

## Native social publishing (not implemented)

Each network requires a developer app, review, and often a business account:

| Network        | API                                | Typical requirement                             |
| -------------- | ---------------------------------- | ----------------------------------------------- |
| Instagram      | Meta Graph API, Content Publishing | Meta app review, Instagram professional account |
| Facebook Pages | Meta Graph API, Pages              | Meta app review                                 |
| LinkedIn       | Community Management API           | Restricted access program for company pages     |
| TikTok         | Content Posting API                | App audit before posts can be public            |
| X              | X API v2                           | Paid API tier                                   |

To add one: implement an adapter beside `src/lib/publishing/webhook.ts` (deliver → outcome), add
the provider to `publish_connections.provider`'s check constraint and to `PROVIDERS`, store OAuth
tokens encrypted with the same `encryptSecret` helper, and branch in `processJob`. The queue,
retries, idempotency and UI states already exist.
