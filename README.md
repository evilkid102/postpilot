# PostPilot

**Social content planning with client approvals. Plan content with clients, not around them.**

PostPilot gives agencies and freelance social managers a content calendar per client, network-style
post previews, and a no-login approval portal. Clients open a review link, see each post as it
will look, and approve or request changes. Every decision records who made it and which version
they saw. Approved posts can be delivered automatically to a signed webhook (Zapier, Make, n8n
or your own API) at their scheduled time.

|        |                                                                                                                                                                                              |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stack  | Next.js 16 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS 4 · Radix UI · Motion · Recharts · TanStack Table · Supabase (Postgres, Auth, Storage, RLS) · Anthropic API · Stripe |
| Tests  | 82 unit tests + 21 database-level tests (RLS, approval workflow, client portal, publishing queue against a live HTTP receiver) + 9 end-to-end tests (Playwright, desktop + mobile)           |
| Status | Feature-complete v1, pre-launch. No users or revenue yet.                                                                                                                                    |

## Quick start (local)

Requirements: Node 20.11+, pnpm 9, Docker Desktop.

```bash
pnpm install
pnpm db:start                      # local Supabase (ports 573xx)
pnpm db:reset                      # migrations + demo agency with three client brands
cp .env.example .env.local         # then paste values from `npx supabase status`
pnpm dev                           # http://localhost:3000
```

Sign in with `demo@postpilot.test` / `demo-password-123` (or **Explore the live demo**). To see the
client side, open `/review/demo-client-review-blue-fern-cafe`. Password-reset mail appears in
Mailpit at http://127.0.0.1:57324.

To try webhook publishing locally, set `CONNECTIONS_ENCRYPTION_KEY` (`openssl rand -hex 32`) and
`ALLOW_PRIVATE_WEBHOOKS=true`, connect a brand to any request bin, and press **Publish now** on an
approved post.

## Scripts

| Command                                  | What it does                                                                    |
| ---------------------------------------- | ------------------------------------------------------------------------------- |
| `pnpm dev` · `pnpm build` · `pnpm start` | Develop / build / serve                                                         |
| `pnpm lint` · `pnpm typecheck`           | ESLint (incl. React Compiler rules) · strict TypeScript                         |
| `pnpm test`                              | Unit + database integration tests (integration skips if Supabase isn't running) |
| `pnpm test:e2e`                          | Playwright suite (needs `db:start` + `db:reset`)                                |
| `pnpm db:reset` · `pnpm db:types`        | Rebuild local DB · regenerate typed schema                                      |
| `pnpm format` · `pnpm format:check`      | Prettier                                                                        |

## What works without third-party accounts

| Capability                                                               | Without keys                                             | With keys                                          |
| ------------------------------------------------------------------------ | -------------------------------------------------------- | -------------------------------------------------- |
| Brands, calendar, posts, previews, approvals, client portal, team, admin | ✅ Full                                                  | ✅ Full                                            |
| Image uploads                                                            | ✅ Full (Supabase Storage)                               | ✅ Full                                            |
| Analytics                                                                | ✅ CSV import from each network’s export                 | Same (no network API pulls)                        |
| Webhook publishing                                                       | Needs `CONNECTIONS_ENCRYPTION_KEY` (no external account) | Deliver to Zapier / Make / n8n / your API          |
| Direct posting to Instagram, Facebook, LinkedIn, TikTok, X               | Not available: “Requires platform approval”              | Not implemented (needs each platform’s app review) |
| AI brief → drafts, caption rewrites                                      | Demo AI (deterministic, labelled)                        | Claude                                             |
| Paid plans                                                               | Disabled with explanation; admin can set plans           | Stripe Checkout + Portal + webhook                 |

## Documentation

- [Product, audience & business model](docs/product.md)
- [Architecture, schema, workflow & API](docs/architecture.md)
- [Integrations: webhook publishing, AI, social platforms](docs/integrations.md)
- [Setup, configuration & deployment](docs/deployment.md)
- [Operating costs, limitations & roadmap](docs/operations.md)
- [SideProjectors sales listing](docs/listing.md)
