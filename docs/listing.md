# SideProjectors listing (draft)

> Fill in the bracketed parts before publishing. Every number below is either a real property of the
> codebase or explicitly marked as a projection. There are no users or revenue.

**Name:** PostPilot

**Tagline:** Social content planning with a no-login client approval portal, for agencies and freelancers.

## Description

PostPilot is a complete, pre-launch SaaS for social media agencies: a content calendar per client,
network-style post previews, and an approval portal clients use through a link, with no account.
Approvals are tied to the exact version the client saw. Approved posts can be delivered
automatically to a signed webhook (Zapier, Make, n8n or any API) on schedule, with retries.

## What you get

- Next.js 16 + Supabase codebase (TypeScript strict), with no paid third-party templates or components.
- Multi-tenant workspaces with roles, invitations, Postgres row-level security and database-enforced
  plan limits.
- Calendar with drag-to-reschedule, post editor with live previews and per-network checks, approval
  workflow with optional internal sign-off, history and comments.
- Client portal with hashed, expiring, revocable links and optional agency branding.
- Webhook publishing queue: HMAC signatures, encrypted secrets, SSRF protection, backoff retries,
  dead-lettering and a delivery log.
- AI "brief → drafts" and caption rewrites (Anthropic), with a labelled demo mode without a key.
- CSV analytics import, dashboards, Stripe billing (Checkout, Portal, webhook), admin console,
  public demo agency that resets nightly.
- Tests: 82 unit, 21 database-level (including a live HTTP receiver for publishing), 9 end-to-end.
- Documentation: product, architecture, integrations, deployment, operations, this listing.

## Target market

Small social media agencies, freelance social managers and in-house teams with an approval step.

## Business model

Subscription, priced per agency by number of client brands: Free / Pro $25 / Business $89 per month
(hypothesis). Clients never need a seat.

## Current status (actual)

- Revenue: **$0**. Customers: **0**. Traffic: **none** (not launched).
- Domain: [none / included].
- Running cost to launch: about $0/month on free tiers (see docs/operations.md).

## Growth opportunities

- Native posting adapters after platform app review (the queue and UI states already exist).
- Agency-focused features: monthly client reports, approval reminders, white-label domain.
- Partnerships with Zapier/Make template galleries using the documented webhook.

## Ideal buyer

A developer-marketer or small agency that wants an approval-first tool for its own clients, or an
indie founder who can bring distribution and complete one native integration.

## Asking price and justification

**Suggested: $[3,000–6,000]** for code, documentation and demo, based on:

- **Rebuild cost (projection):** an experienced developer would need roughly [6–10] weeks to reach
  the same scope and test coverage.
- **No traction:** pre-revenue listings typically trade on rebuild value; any real users or a
  waitlist before listing would move the price more than further features.
- **Integration risk disclosed:** native posting is not included and requires platform approvals.

Reasons for sale: [your reason].
