# Architecture

PostPilot is a Next.js 16 App Router app on Supabase. Authorisation has three layers: an
optimistic proxy redirect, a data-access layer with a role/capability matrix, and **Postgres RLS
plus security-definer RPCs as the real boundary**. Every status change happens inside the database.

## Tenancy

`workspaces` (an agency) → `brands` (its clients) → `posts` → comments, events, publish jobs,
metrics. Every tenant table carries `workspace_id`; children use composite foreign keys such as
`(workspace_id, brand_id) → brands(workspace_id, id)`, so a row can never point at another
agency's data even if application code had a bug.

## Database schema

| Table                            | Purpose                                                           | Notes                                                          |
| -------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------- |
| `plan_limits`                    | Plan caps and feature flags                                       | Read by triggers and RPCs                                      |
| `profiles`                       | 1:1 with `auth.users`                                             | Users may update only `full_name`                              |
| `workspaces`                     | Agency, plan, portal branding                                     | Members may update `name`, `portal_name`, `portal_accent` only |
| `memberships`                    | Roles: owner / admin / member                                     | Seat cap trigger; owner can't be removed or demoted            |
| `invitations`                    | 7-day invite tokens                                               | Owner/admin only                                               |
| `brands`                         | Client brands: colour, voice, default channels, internal sign-off | Brand cap trigger; internal sign-off only on Business          |
| `posts`                          | Content, channels, schedule, status, `revision`, media paths      | Status is not writable by clients; see workflow                |
| `post_comments`                  | Team comments, internal notes, client comments                    | Internal notes never returned to the portal                    |
| `post_events`                    | Status history (who, when, note)                                  | Written only by RPCs/triggers                                  |
| `review_links`                   | Client links: SHA-256 token hash, label, expiry, revocation       | Raw token is never stored                                      |
| `publish_connections`            | Per-brand webhook URL + AES-256-GCM encrypted signing secret      | `secret_ciphertext` is not selectable by any user              |
| `publish_jobs`                   | Delivery queue: attempts, backoff, status, response               | Unique per (post, connection, revision): the idempotency key   |
| `metric_imports`, `post_metrics` | Imported analytics                                                | Replaced atomically per (brand, channel, date, url)            |
| `usage_counters`                 | Monthly AI usage                                                  | Incremented by `consume_ai_generation`                         |
| `subscriptions`                  | Stripe state                                                      | Written by the webhook (service role)                          |
| `activity_log`                   | Audit trail and notifications                                     | Members read their workspace                                   |

Storage: private bucket `post-media` (images only, 8 MB), path `{workspace_id}/{brand_id}/{uuid}.ext`,
with workspace-scoped storage policies. Media is served through short-lived signed URLs.

## Approval workflow

```
draft ──submit──▶ internal_review ──sign-off (owner/admin)──▶ client_review ──approve──▶ approved ──▶ published
  ▲                    │ request changes                          │ request changes                    │
  └──────── withdraw ◀─┴──────────── changes_requested ◀─────────┘                                    │
                                                                    edit content of an approved post ──┘ (back to draft)
```

- `submit_post`, `review_post_internal`, `withdraw_post`, `mark_post_published`,
  `portal_decide`, `portal_comment` are `security definer` functions with explicit checks.
- `guard_post_content` (trigger) bumps `revision` on any content change, sends approved posts
  back to draft, and freezes published posts.
- `portal_decide` requires the revision the client saw. If the team edited the post since, the
  decision is rejected with "reload to see the latest version".

## Client portal

`/review/[token]` calls `portal_get(token)` with no session. The function hashes the token, checks
expiry, revocation and workspace status, and returns only that brand's posts in review or recently
decided, plus non-internal comments. Media paths returned by the RPC are signed server-side with
the service role (2-hour URLs). Responses carry `Referrer-Policy: no-referrer` and
`X-Robots-Tag: noindex`. Decisions and comments are rate-limited per IP.

## Publishing pipeline

1. `enqueue_due_publish_jobs()` inserts a job for each approved post whose time has come and whose
   brand has an active connection (idempotent: unique per post revision and connection).
2. `claim_publish_jobs(n)` moves due jobs to `running` with `FOR UPDATE SKIP LOCKED`, so concurrent
   workers never double-send; jobs stuck in `running` for 5 minutes are reclaimed.
3. The worker re-checks the post is still approved at the same revision, validates the URL against
   SSRF rules (public https only, DNS-resolved addresses checked), decrypts the secret, signs a JSON
   payload and POSTs with a 10 s timeout and no redirects.
4. `complete_publish_job` records the result: success marks the post published; 5xx/408/429/network
   errors retry after 1, 5 and 25 minutes; 4xx or a changed post is final (`dead`), surfaced on the
   post, the Publishing page and in notifications. A person can retry a dead job once it's fixed.

Triggers: `/api/cron/publish` (Bearer `CRON_SECRET`) from GitHub Actions every 5 minutes, Vercel Cron
(daily fallback on Hobby), or **Publish now** on a post.

## Server actions and routes

| Module                            | Actions                                                                                                                                                      |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `w/[slug]/posts/actions.ts`       | `savePost`, `reschedulePost`, `transitionPost`, `markPublished`, `publishNow`, `deletePost`, `addComment`, `uploadMedia`, `generateDrafts`, `rewriteCaption` |
| `w/[slug]/brands/actions.ts`      | `createBrand`, `updateBrand`, `setBrandArchived`, `createReviewLink`, `revokeReviewLink`                                                                     |
| `w/[slug]/publishing/actions.ts`  | `saveConnection`, `rotateSecret`, `setConnectionActive`, `deleteConnection`, `sendTestEvent`, `retryJob`                                                     |
| `w/[slug]/analytics/actions.ts`   | `importMetrics`                                                                                                                                              |
| `review/[token]/actions.ts`       | `decide`, `comment` (public, token-scoped, rate-limited)                                                                                                     |
| team / settings / billing / admin | Invitations and roles, workspace and portal branding, Stripe checkout/portal, admin console                                                                  |

All actions go through `runWorkspaceAction` (auth, membership, per-user write rate limit, safe error
mapping) and re-validate input with the same Zod schemas the forms use.

| Route                      | Auth                  | Purpose                          |
| -------------------------- | --------------------- | -------------------------------- |
| `GET /api/cron/publish`    | `Bearer $CRON_SECRET` | One pass of the publishing queue |
| `GET /api/cron/reset-demo` | `Bearer $CRON_SECRET` | Rebuild the demo agency          |
| `POST /api/stripe/webhook` | Stripe signature      | Subscription sync                |
| `GET /auth/callback`       | One-time code         | Email confirmation, recovery     |

## Rendering and time zones

Cache Components is off: nearly every page is per-tenant. Dates in client components that depend on
the viewer's time zone (calendar grid, portal, tables) render after hydration (`useIsClient`,
`<LocalTime>`), so server and client output always match. Times are stored as `timestamptz`.

## Security notes

- Secrets: Supabase secret key, Stripe keys, Anthropic key, `CONNECTIONS_ENCRYPTION_KEY` and
  `CRON_SECRET` are server-only. Webhook signing secrets are shown once and stored encrypted.
- Uploads are type-checked by magic bytes (PNG, JPEG, WebP, GIF only; SVG rejected).
- AI prompts treat briefs and brand voice as untrusted content; model output is clamped and always
  saved as drafts for human review.
- No compliance certifications are claimed.
