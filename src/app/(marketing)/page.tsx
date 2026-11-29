import { Reveal } from '@/components/motion'
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  CircleDashed,
  Eye,
  Link2,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  type LucideIcon,
} from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { features as configured } from '@/lib/env'
import { PROVIDERS } from '@/lib/publishing/providers'
import { DemoButton } from './demo-button'
import { HeroDemo } from './hero-demo'

export const metadata: Metadata = {
  title: { absolute: 'PostPilot: social content planning with client approvals' },
  description:
    'Plan social content with your clients, not around them. A shared calendar, realistic previews and a no-login approval portal for agencies and freelancers.',
  alternates: { canonical: '/' },
}

/** Public, fixed demo token seeded by `seed_demo_workspace`. It only works when the demo is set up. */
const DEMO_REVIEW_PATH = '/review/demo-client-review-blue-fern-cafe'

const STEPS = [
  {
    icon: CalendarDays,
    title: 'Plan the month',
    body: 'Draft posts on a calendar per client, or turn a campaign brief into a week of drafts in the brand’s voice.',
  },
  {
    icon: Link2,
    title: 'Send one link',
    body: 'Clients open a review link and see each post the way it will look on Instagram, LinkedIn, Facebook, TikTok or X.',
  },
  {
    icon: CheckCircle2,
    title: 'Get a clear yes',
    body: 'They approve or request changes per post. You see who decided what and when, and approved posts go out on schedule.',
  },
]

const FEATURES = [
  {
    icon: Eye,
    title: 'Previews clients understand',
    body: 'Network-style previews with the right crop and “see more” cut-offs, plus character and hashtag checks per channel.',
  },
  {
    icon: ShieldCheck,
    title: 'Approvals that hold up',
    body: 'Every decision records the reviewer and the exact version they saw. Edit an approved post and it goes back for approval.',
  },
  {
    icon: Users,
    title: 'Internal sign-off',
    body: 'On Business, a lead approves posts before the client sees them. Internal notes never reach the portal.',
  },
  {
    icon: Sparkles,
    title: 'Brief → drafts',
    body: 'Paste a brief, pick channels, get a week of drafts. Everything starts as a draft for your team to edit.',
  },
  {
    icon: Send,
    title: 'Publishing via webhook',
    body: 'Approved posts are sent to Zapier, Make, n8n or your API at their time. Deliveries are signed and retried if they fail.',
  },
  {
    icon: BarChart3,
    title: 'Results in one place',
    body: 'Import each network’s CSV export to see impressions, engagement rate and top posts across clients.',
  },
]

const PORTAL_POINTS: Array<[LucideIcon, string]> = [
  [Link2, 'One link per client contact, with an expiry date. Revoke it any time.'],
  [MessageSquare, 'Approve, request changes, or just comment, post by post.'],
  [Lock, 'Clients only see posts you’ve sent for review. Internal notes stay internal.'],
]

const USE_CASES = [
  [
    'Social media agencies',
    'One calendar per client, one approval flow, no extra seats for clients.',
  ],
  [
    'Freelance social managers',
    'Look organised from day one, with your own name and colour on the portal (Pro).',
  ],
  [
    'In-house teams',
    'Route posts through a manager or legal with internal sign-off before stakeholders see them.',
  ],
] as const

const FAQ = [
  {
    q: 'Do my clients need an account?',
    a: 'No. You send a review link. They type their name and approve, request changes or comment. Links expire and can be revoked at any time.',
  },
  {
    q: 'Does PostPilot post to Instagram or LinkedIn directly?',
    a: 'Not yet. Direct posting needs each network’s developer app review. Today, approved posts can be sent automatically to a signed webhook (Zapier, Make, n8n or your own API), or marked as published once you post them.',
  },
  {
    q: 'What happens if someone edits a post after approval?',
    a: 'It goes back to draft and needs approving again. A client approval is tied to the exact version they saw, so a stale approval is rejected.',
  },
  {
    q: 'Is the AI required?',
    a: 'No. AI drafting and rewrites are optional and only run when you ask. Without an API key configured, a clearly labelled demo generator is used.',
  },
]

export default function LandingPage() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(49_86_245/0.14),transparent)] dark:bg-[radial-gradient(closest-side,rgb(67_105_247/0.22),transparent)]"
        />
        <div className="relative mx-auto grid max-w-6xl gap-14 px-6 pt-20 pb-24 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:pt-28">
          <div>
            <Reveal>
              <p className="border-border bg-surface text-muted-foreground inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[12.5px] shadow-xs">
                <span className="bg-sunbeam-400 size-1.5 rounded-full" aria-hidden /> For agencies
                and freelance social managers
              </p>
            </Reveal>
            <Reveal delay={0.05}>
              <h1 className="font-display mt-6 text-[46px] leading-[1.02] font-bold tracking-[-0.03em] md:text-[64px]">
                Plan content with clients,{' '}
                <span className="text-signal-600 dark:text-signal-400">not around them.</span>
              </h1>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="text-muted-foreground mt-6 max-w-xl text-[17px] leading-relaxed">
                A content calendar for every client, previews that look like the real thing, and an
                approval link your clients can use in seconds, with no login and no seat.
              </p>
            </Reveal>
            <Reveal delay={0.15} className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/signup">
                  Start free <ArrowRight />
                </Link>
              </Button>
              {configured.demo && <DemoButton />}
            </Reveal>
            <Reveal delay={0.2}>
              <p className="text-muted-foreground mt-4 text-[12.5px]">
                Free for one client. No credit card.
                {configured.demo && (
                  <>
                    {' '}
                    <Link
                      href={DEMO_REVIEW_PATH}
                      className="text-accent font-medium hover:underline"
                    >
                      See what your client sees →
                    </Link>
                  </>
                )}
              </p>
            </Reveal>
          </div>
          <HeroDemo />
        </div>
      </section>

      <section id="how" className="border-border bg-surface border-t py-24">
        <div className="mx-auto max-w-6xl px-6">
          <Reveal onScroll>
            <h2 className="font-display max-w-2xl text-[36px] font-semibold tracking-tight md:text-[44px]">
              From brief to approved in three steps.
            </h2>
          </Reveal>
          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <Reveal key={s.title} onScroll delay={i * 0.08}>
                <li className="border-border bg-background h-full rounded-xl border p-6">
                  <span className="bg-signal-50 text-signal-700 dark:bg-signal-500/15 dark:text-signal-300 inline-flex size-9 items-center justify-center rounded-lg">
                    <s.icon className="size-[18px]" />
                  </span>
                  <h3 className="mt-4 text-[15.5px] font-semibold">
                    <span className="text-muted-foreground mr-1.5 font-mono text-[12px]">
                      0{i + 1}
                    </span>
                    {s.title}
                  </h3>
                  <p className="text-muted-foreground mt-1.5 text-[14px] leading-relaxed">
                    {s.body}
                  </p>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section id="features" className="py-24">
        <div className="mx-auto max-w-6xl px-6">
          <Reveal onScroll>
            <h2 className="font-display max-w-2xl text-[36px] font-semibold tracking-tight md:text-[44px]">
              Fewer email threads. Fewer “which version?” moments.
            </h2>
          </Reveal>
          <div className="mt-12 grid gap-x-10 gap-y-12 md:grid-cols-3">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} onScroll delay={(i % 3) * 0.06}>
                <f.icon className="text-signal-600 dark:text-signal-400 size-5" />
                <h3 className="mt-4 text-[15px] font-semibold">{f.title}</h3>
                <p className="text-muted-foreground mt-1.5 text-[14px] leading-relaxed">{f.body}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="border-border bg-surface border-t py-24">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 lg:grid-cols-2 lg:items-center">
          <Reveal onScroll>
            <p className="text-accent text-[13px] font-semibold">The client portal</p>
            <h2 className="font-display mt-2 text-[34px] font-semibold tracking-tight md:text-[40px]">
              Approval in the time it takes to read the post.
            </h2>
            <ul className="text-muted-foreground mt-6 space-y-3 text-[14.5px]">
              {PORTAL_POINTS.map(([Icon, text]) => (
                <li key={text} className="flex gap-3">
                  <Icon className="text-foreground mt-0.5 size-4 shrink-0" /> {text}
                </li>
              ))}
            </ul>
            {configured.demo && (
              <Button asChild variant="secondary" className="mt-7">
                <Link href={DEMO_REVIEW_PATH}>
                  Open the demo portal <ArrowRight />
                </Link>
              </Button>
            )}
          </Reveal>
          <Reveal onScroll delay={0.1}>
            <div
              className="border-border bg-background shadow-pop rounded-2xl border p-5"
              aria-label="Illustration of the client portal"
            >
              <div className="flex items-center gap-3">
                <span
                  className="flex size-9 items-center justify-center rounded-lg bg-[#1F8A5B] text-[13px] font-bold text-white"
                  aria-hidden
                >
                  B
                </span>
                <div>
                  <p className="font-display font-semibold">Blue Fern Café</p>
                  <p className="text-muted-foreground text-[12px]">
                    Shared by your agency · 3 to review
                  </p>
                </div>
              </div>
              <div className="border-border bg-surface mt-4 rounded-xl border p-4">
                <p className="text-[14px] font-semibold">Autumn menu launch</p>
                <p className="text-muted-foreground mt-1 text-[13px]">
                  Our autumn menu lands Thursday: roast pumpkin toast, chai pancakes and a maple
                  flat white. Come say hi 🍂
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2" aria-hidden>
                  <span className="bg-accent inline-flex h-9 items-center justify-center gap-2 rounded-md text-[13px] font-medium text-white">
                    <CheckCircle2 className="size-4" /> Approve
                  </span>
                  <span className="border-border inline-flex h-9 items-center justify-center rounded-md border text-[13px] font-medium">
                    Request changes
                  </span>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <section id="integrations" className="py-24">
        <div className="mx-auto max-w-6xl px-6">
          <Reveal onScroll>
            <h2 className="font-display text-[34px] font-semibold tracking-tight md:text-[40px]">
              Integrations, honestly.
            </h2>
            <p className="text-muted-foreground mt-3 max-w-2xl text-[15px]">
              What works today, and what needs each platform’s approval first.
            </p>
          </Reveal>
          <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PROVIDERS.map((p, i) => (
              <Reveal key={p.id} onScroll delay={(i % 3) * 0.05}>
                <li className="border-border bg-surface h-full rounded-xl border p-5">
                  <p className="flex items-center gap-2 text-[14.5px] font-semibold">
                    {p.status === 'available' ? (
                      <CheckCircle2 className="size-4 text-emerald-600" />
                    ) : (
                      <CircleDashed className="text-muted-foreground size-4" />
                    )}
                    {p.name}
                  </p>
                  <p className="text-muted-foreground mt-1 text-[12.5px] font-medium">
                    {p.status === 'available' ? 'Available now' : 'Requires platform approval'}
                  </p>
                  <p className="text-muted-foreground mt-2 text-[13.5px] leading-relaxed">
                    {p.description}
                  </p>
                </li>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-border bg-surface border-t py-20">
        <div className="mx-auto grid max-w-6xl gap-6 px-6 md:grid-cols-3">
          {USE_CASES.map(([title, body], i) => (
            <Reveal key={title} onScroll delay={i * 0.06}>
              <h3 className="font-display text-[18px] font-semibold">{title}</h3>
              <p className="text-muted-foreground mt-1.5 text-[14px]">{body}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="py-24">
        <div className="mx-auto max-w-3xl px-6">
          <Reveal onScroll>
            <h2 className="font-display text-center text-[36px] font-semibold tracking-tight">
              Questions
            </h2>
          </Reveal>
          <dl className="divide-border border-border mt-10 divide-y border-y">
            {FAQ.map((f) => (
              <Reveal key={f.q} onScroll>
                <details className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between text-[15px] font-medium">
                    <dt>{f.q}</dt>
                    <span
                      aria-hidden
                      className="text-muted-foreground transition-transform duration-200 group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <dd className="text-muted-foreground mt-2 text-[14.5px] leading-relaxed">
                    {f.a}
                  </dd>
                </details>
              </Reveal>
            ))}
          </dl>
        </div>
      </section>

      <section className="px-6 pb-24">
        <Reveal
          onScroll
          className="bg-ink-950 relative mx-auto max-w-5xl overflow-hidden rounded-2xl px-8 py-14 text-center text-white"
        >
          <span
            aria-hidden
            className="bg-sunbeam-400/25 absolute -top-16 -right-16 size-56 rounded-full blur-3xl"
          />
          <h2 className="font-display relative text-[36px] font-semibold tracking-tight md:text-[46px]">
            Your next approval round, done by Friday.
          </h2>
          <p className="relative mx-auto mt-3 max-w-lg text-[15.5px] text-zinc-400">
            Add a client, draft a week of posts and send the link, all in about ten minutes.
          </p>
          <Button asChild size="lg" className="relative mt-7">
            <Link href="/signup">
              Start free <ArrowRight />
            </Link>
          </Button>
        </Reveal>
      </section>
    </>
  )
}
