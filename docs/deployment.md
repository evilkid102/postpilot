# Setup, configuration and deployment

Target: **Vercel** (Next.js) + **Supabase Cloud** (Postgres, Auth, Storage). Both have free tiers
that are enough to launch. Scheduled publishing uses a free GitHub Actions schedule.

## 1. Create the Supabase project

1. Create a project at supabase.com in the region closest to your customers.
2. Link and push from the repository root:
   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push            # applies everything in supabase/migrations
   ```
   This also creates the private `post-media` storage bucket and its policies.
   **Do not run `supabase/seed.sql` in production.** It creates test users with known passwords.
3. **Auth → URL Configuration:** Site URL `https://your-domain.com`; redirect URL `https://your-domain.com/**`.
4. **Auth → Providers → Email:** keep _Confirm email_ on.
5. **Auth → SMTP:** configure a real sender (Resend, Postmark…). The built-in sender is for testing.
6. Copy the Project URL, publishable key and secret key (Project Settings → API Keys).

## 2. Deploy to Vercel

1. Import the repository (the app is at the repository root).
2. Environment variables (Production and Preview):

| Variable                                                                                  | Required | Notes                                                                                                                          |
| ----------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_APP_URL`                                                                     | ✅       | `https://your-domain.com`, no trailing slash. Review links use it                                                              |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`                        | ✅       | Safe to expose; RLS protects data                                                                                              |
| `SUPABASE_SECRET_KEY`                                                                     | ✅       | **Server only**                                                                                                                |
| `CRON_SECRET`                                                                             | ✅       | `openssl rand -hex 32`. Protects both cron routes                                                                              |
| `CONNECTIONS_ENCRYPTION_KEY`                                                              | optional | `openssl rand -hex 32`. Enables webhook publishing. **Back it up; never rotate casually** (existing secrets become unreadable) |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`                                                    | optional | AI drafting and rewrites                                                                                                       |
| `RESEND_API_KEY`, `EMAIL_FROM`                                                            | optional | Invitation emails                                                                                                              |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO`, `STRIPE_PRICE_BUSINESS` | optional | All four enable billing                                                                                                        |
| `DEMO_USER_EMAIL`, `DEMO_USER_PASSWORD`                                                   | optional | Public demo (§4)                                                                                                               |

Never set `ALLOW_PRIVATE_WEBHOOKS` in production (it is ignored there anyway).

3. Deploy. `vercel.json` registers two daily crons (demo reset and a publishing fallback). Vercel's
   Hobby plan only allows daily crons.

## 3. On-time publishing

Approved posts are delivered by `GET /api/cron/publish`. Choose one:

- **GitHub Actions (free, included):** add repository secrets `APP_URL` and `CRON_SECRET`. The
  workflow `.github/workflows/publish-cron.yml` calls the endpoint every 5 minutes. (GitHub may delay
  scheduled runs at busy times; expect minutes, not seconds.)
- **Vercel Pro:** change the publish cron in `vercel.json` to `*/5 * * * *`.
- **Any scheduler** (cron-job.org, EasyCron, a server cron) sending `Authorization: Bearer $CRON_SECRET`.

The endpoint is safe to call concurrently.

## 4. Public demo agency (recommended for sales)

1. Supabase → Authentication → Users → **Add user** `demo@your-domain.com` (auto-confirm), optionally
   two more as fictional team members.
2. SQL editor:
   ```sql
   select public.seed_demo_workspace(
     (select id from auth.users where email = 'demo@your-domain.com'),
     array(select id from auth.users where email in ('member1@your-domain.com', 'member2@your-domain.com'))
   );
   ```
3. Set `DEMO_USER_EMAIL` / `DEMO_USER_PASSWORD` and redeploy. The demo includes a public review link
   at `/review/demo-client-review-blue-fern-cafe` (fixed token, demo only) and resets nightly.

## 5. Platform admin

```sql
update public.profiles set is_platform_admin = true where email = 'you@your-domain.com';
```

Then visit `/admin`.

## 6. Stripe (when ready to charge)

1. Create monthly Prices: Pro $25, Business $89.
2. Webhook endpoint `https://your-domain.com/api/stripe/webhook` for `checkout.session.completed`,
   `customer.subscription.created|updated|deleted`.
3. Configure the Customer Portal (plan switching between the two prices, cancellation).
4. Set the four `STRIPE_*` variables, redeploy, and test in **test mode** (card `4242 4242 4242 4242`).

## 7. Backups and recovery

- Supabase Pro includes daily backups (7 days); point-in-time recovery is an add-on. On the free tier,
  schedule `supabase db dump` (e.g. a GitHub Action) to private storage.
- Storage objects (images) aren't in database dumps; copy the `post-media` bucket separately if needed.
- Keep `CONNECTIONS_ENCRYPTION_KEY` in a password manager. Without it, webhook secrets must be
  re-generated (rotate secret on each destination).

## 8. Local development and verification

See the [README](../README.md#quick-start-local). Local Supabase uses ports 57320–57329; Mailpit is at
http://127.0.0.1:57324; the E2E server runs on port 3300.

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm db:reset && pnpm test:e2e
```

CI (`.github/workflows/ci.yml`) runs format check, lint, typecheck, unit tests and build on every push.
