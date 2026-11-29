# Reconly

**Invoice and bank reconciliation for bookkeepers. Reconcile in minutes, review only the exceptions.**

Reconly matches supplier invoices (and sales invoices) to bank-statement lines across many
clients. A deterministic matching engine proposes matches with human-readable evidence, finds
split and partial payments, catches duplicate bills and double-imported bank lines, and queues
everything that needs judgement. Nothing is reconciled without a person confirming it.

|        |                                                                                                                                                                                                                                      |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Stack  | Next.js 16 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS 4 · Radix UI · Motion · Recharts · TanStack Table · Supabase (Postgres, Auth, Storage, RLS) · Anthropic API · pdf-lib · PapaParse · read-excel-file · Stripe |
| Tests  | 101 unit tests (matching engine, import parsing, uploads, reports…) + 12 database-level integrity tests + 8 end-to-end tests (Playwright, desktop + mobile)                                                                          |
| Status | Feature-complete v1, pre-launch. No users or revenue yet.                                                                                                                                                                            |

## Quick start (local)

Requirements: Node 20.11+, pnpm 9, Docker Desktop.

```bash
pnpm install
pnpm db:start                      # local Supabase (ports 563xx)
pnpm db:reset                      # migrations + demo firm with three clients
cp .env.example .env.local         # then paste values from `npx supabase status`
pnpm dev                           # http://localhost:3000
```

Sign in with `demo@reconly.test` / `demo-password-123` (or **Explore the live demo**), open a client
and press **Run reconciliation**. Sample files for trying uploads live in `tests/fixtures/`.

## Scripts

| Command                                  | What it does                                                                    |
| ---------------------------------------- | ------------------------------------------------------------------------------- |
| `pnpm dev` · `pnpm build` · `pnpm start` | Develop / build / serve                                                         |
| `pnpm lint` · `pnpm typecheck`           | ESLint (incl. React Compiler rules) · strict TypeScript                         |
| `pnpm test`                              | Unit + database integration tests (integration skips if Supabase isn't running) |
| `pnpm test:e2e`                          | Playwright suite (needs `db:start` + `db:reset`)                                |
| `pnpm db:reset` · `pnpm db:types`        | Rebuild local DB · regenerate typed schema                                      |

## What works without third-party accounts

| Capability                                                                                  | Without keys                                                 | With keys                                       |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------- |
| Clients, invoices, bank import, matching engine, exceptions, reports (CSV/PDF), team, admin | ✅ Full                                                      | ✅ Full                                         |
| Invoice document upload & preview                                                           | ✅ Full (Supabase Storage)                                   | ✅ Full                                         |
| AI invoice extraction                                                                       | Unavailable. Clearly stated; manual entry beside the preview | Claude reads PDFs/images into a form you review |
| Exception explanations                                                                      | Deterministic guided explanations                            | Claude explanations                             |
| Paid plans                                                                                  | Disabled with explanation; admin can set plans               | Stripe Checkout + Portal + webhook              |

## Documentation

- [Product, audience & business model](docs/product.md)
- [Architecture, schema, matching engine & API](docs/architecture.md)
- [Setup, configuration & deployment](docs/deployment.md)
- [Operating costs, limitations & roadmap](docs/operations.md)
- [SideProjectors sales listing](docs/listing.md)
