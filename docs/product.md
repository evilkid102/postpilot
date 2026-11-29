# Product, audience and business model

## The problem

Agencies and freelance social managers spend a surprising share of each week chasing approvals:
screenshots in email threads, comments scattered across chat, and the recurring "which version did
the client approve?" Mainstream schedulers treat approval as an add-on. Many charge per channel or
per seat, which punishes agencies for adding clients or letting clients log in.

## Positioning

**"Plan content with clients, not around them."** PostPilot is a content calendar whose main feature is
a frictionless client approval portal. Clients review through a link, with no account and no seat.

| Wedge                   | What it means in the product                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| Approval portal first   | Network-style previews, per-post approve / request changes / comment, reviewer name recorded  |
| Approvals that hold up  | Each decision is tied to the post revision the client saw; editing an approved post resets it |
| Flat per-agency pricing | Plans scale by client brands, not channels or seats; clients never need a seat                |
| Brief → drafts          | A campaign brief becomes a week of drafts in the brand voice (Claude, or labelled Demo AI)    |
| Honest publishing       | Signed webhook delivery works today; native network posting is listed as needing app review   |

## Target customers

- Small social media agencies (2–15 people) managing 5–25 client brands.
- Freelance social media managers who want to look organised to clients.
- In-house teams that route posts through a manager or legal (internal sign-off).

## Competitors (indicative, re-check before publishing)

| Product   | Approval model                                | Pricing shape                          |
| --------- | --------------------------------------------- | -------------------------------------- |
| Planable  | Strong approvals, multi-level on higher tiers | Per workspace / per user               |
| Buffer    | Basic approvals                               | Per channel                            |
| Later     | Approvals on higher plans                     | Per seat / social set                  |
| Hootsuite | Enterprise-style approvals                    | Per user, expensive for small agencies |

PostPilot is not trying to beat these on publishing breadth. It competes on approval experience,
price shape and simplicity for small agencies.

## Plans (hypothesis, enforced in the database)

|                         | Free | Pro ($25/mo)               | Business ($89/mo)          |
| ----------------------- | ---- | -------------------------- | -------------------------- |
| Client brands           | 1    | 5                          | 25                         |
| Scheduled posts / month | 30   | 500                        | Unlimited                  |
| Team members            | 1    | 3                          | 10                         |
| Client approval portal  | ✓    | ✓ + agency name and colour | ✓ + agency name and colour |
| Internal sign-off step  | –    | –                          | ✓                          |
| AI generations / month  | 20   | 500                        | 3,000                      |

Limits live in `plan_limits` and are enforced by triggers and RPCs (brand cap, schedule cap, seat
cap, AI quota, internal-approval feature gate), not just hidden in the UI.

## Feature list (v1)

- **Calendar**: month grid with drag-to-reschedule (approval kept when only the time changes),
  unscheduled tray, per-client filter, mobile agenda view.
- **Post editor**: channels, caption with per-network length and hashtag checks, images (magic-byte
  validated, private storage), schedule in local time, live previews for Instagram, Facebook,
  LinkedIn, TikTok and X, AI rewrite (shorter / friendlier / professional / add CTA).
- **Workflow**: draft → (internal review) → with client → approved / changes requested →
  published, with full history, internal notes, and client comments.
- **Client portal**: hashed, expiring, revocable review links; name capture; approve / request
  changes / comment; optional agency branding; rate-limited.
- **Approvals queue**: sign-offs, requested changes, waiting on clients, approved-not-published.
- **Publishing**: per-brand signed webhook, test ping, secret rotation, pause, delivery log,
  automatic retries with backoff, dead-lettering and manual retry.
- **Analytics**: CSV import with header detection, impressions/engagement trends, channel
  breakdown, top posts matched by live URL.
- **Overview**: KPIs (scheduled next 7 days, waiting on clients, average approval time,
  first-pass approval rate), posts at risk, weekly volume, client activity.
- **Platform**: auth (sign-up, sign-in, reset), workspaces, invitations and roles, Stripe billing,
  platform admin, public demo agency that resets nightly.

## Current status

Pre-launch. There are **no users, customers, revenue or traffic**. All numbers in the demo are
fictional and labelled as such.
