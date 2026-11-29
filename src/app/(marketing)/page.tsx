import { Reveal } from '@/components/motion'
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  FileSpreadsheet,
  FileText,
  ListChecks,
  ScanText,
  ShieldCheck,
  Sparkles,
  Split,
} from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { features as configured } from '@/lib/env'
import { DemoButton } from './demo-button'
import { HeroDemo } from './hero-demo'

export const metadata: Metadata = {
  title: { absolute: 'Reconly: invoice and bank reconciliation for bookkeepers' },
  description:
    'Match invoices to bank transactions across every client. Reconly flags duplicates, partial payments and discrepancies, explains why, and leaves every decision to you.',
  alternates: { canonical: '/' },
}

const STEPS = [
  {
    icon: FileText,
    title: 'Add invoices',
    body: 'Upload PDFs or photos. AI reads supplier, number, dates and totals, and you check them before saving.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Import the bank statement',
    body: 'CSV or Excel from any bank. Columns are detected automatically, and re-imports are deduplicated.',
  },
  {
    icon: ListChecks,
    title: 'Review, don’t search',
    body: 'Confirm suggested matches in a click. Only the exceptions need your attention.',
  },
]

const FEATURES = [
  {
    icon: Split,
    title: 'Split & partial payments',
    body: 'Two or three payments that add up to one bill are found automatically. Short payments are flagged with the balance.',
  },
  {
    icon: AlertTriangle,
    title: 'Duplicates caught early',
    body: 'Bills entered twice and bank lines imported twice are flagged before anyone pays twice.',
  },
  {
    icon: ShieldCheck,
    title: 'Explainable matching',
    body: 'Every suggestion shows its evidence: amount, reference, supplier and timing. Nothing is reconciled without a person.',
  },
  {
    icon: Building2,
    title: 'Built for many clients',
    body: 'Each client has its own currency, tolerances and payment window. See the whole firm at a glance.',
  },
  {
    icon: ScanText,
    title: 'AI where it helps',
    body: 'Invoice extraction and plain-English explanations of discrepancies. Never silent decisions about money.',
  },
  {
    icon: FileText,
    title: 'Month-end ready',
    body: 'Summary, outstanding with ageing, supplier and exception reports, as CSV or PDF.',
  },
]

const FAQ = [
  {
    q: 'Does Reconly replace Xero or QuickBooks?',
    a: 'No. It sits alongside your ledger. Use it to check bills against bank activity across clients, clear exceptions, then post or confirm in your accounting system with confidence.',
  },
  {
    q: 'Will it reconcile anything automatically?',
    a: 'No. The engine suggests matches with reasons and a confidence score. A person confirms each one, or bulk-confirms exact matches. Every match can be undone.',
  },
  {
    q: 'Which banks are supported?',
    a: 'Any bank that exports CSV or Excel. Single signed-amount columns and separate debit/credit columns both work, with day-first or month-first dates.',
  },
  {
    q: 'How is client data kept separate?',
    a: 'Every firm is isolated in the database with row-level security, and invoice documents are stored privately and served through short-lived links.',
  },
]

export default function LandingPage() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 [background-image:linear-gradient(var(--border)_1px,transparent_1px)] [mask-image:radial-gradient(70%_60%_at_50%_0%,black,transparent)] [background-size:100%_44px] opacity-60"
        />
        <div className="relative mx-auto grid max-w-6xl gap-14 px-6 pt-20 pb-24 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:pt-28">
          <div>
            <Reveal>
              <p className="border-border bg-surface text-muted-foreground inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[12.5px] shadow-xs">
                <Sparkles className="text-ledger-600 size-3.5" /> For bookkeepers, finance teams and
                e-commerce operators
              </p>
            </Reveal>
            <Reveal delay={0.05}>
              <h1 className="mt-6 text-[46px] leading-[1.04] font-semibold tracking-[-0.03em] md:text-[62px]">
                Reconcile in minutes.{' '}
                <span className="text-ledger-600 dark:text-ledger-400">
                  Review only the exceptions.
                </span>
              </h1>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="text-muted-foreground mt-6 max-w-xl text-[17px] leading-relaxed">
                Reconly matches invoices to bank transactions across every client, catches
                duplicates, partial payments and discrepancies, and shows you exactly why.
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
              </p>
            </Reveal>
          </div>
          <HeroDemo />
        </div>
      </section>

      <section id="how" className="border-border bg-surface border-t py-24">
        <div className="mx-auto max-w-6xl px-6">
          <Reveal onScroll>
            <h2 className="max-w-2xl text-[36px] font-semibold tracking-tight md:text-[44px]">
              Three steps from statement to sign-off.
            </h2>
          </Reveal>
          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <Reveal key={s.title} onScroll delay={i * 0.08}>
                <li className="border-border bg-background h-full rounded-xl border p-6">
                  <span className="money text-ledger-600 text-[12px]">0{i + 1}</span>
                  <s.icon className="text-foreground mt-3 size-5" />
                  <h3 className="mt-3 text-[15.5px] font-semibold">{s.title}</h3>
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
            <h2 className="max-w-2xl text-[36px] font-semibold tracking-tight md:text-[44px]">
              The spreadsheet work, handled. The judgement calls, yours.
            </h2>
          </Reveal>
          <div className="mt-12 grid gap-x-10 gap-y-12 md:grid-cols-3">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} onScroll delay={(i % 3) * 0.06}>
                <f.icon className="text-ledger-600 size-5" />
                <h3 className="mt-4 text-[15px] font-semibold">{f.title}</h3>
                <p className="text-muted-foreground mt-1.5 text-[14px] leading-relaxed">{f.body}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="border-border bg-surface border-t py-24">
        <div className="mx-auto max-w-3xl px-6">
          <Reveal onScroll>
            <h2 className="text-center text-[36px] font-semibold tracking-tight">Questions</h2>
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

      <section className="px-6 py-24">
        <Reveal
          onScroll
          className="bg-ink-950 mx-auto max-w-5xl rounded-2xl px-8 py-14 text-center text-white"
        >
          <h2 className="text-[36px] font-semibold tracking-tight md:text-[46px]">
            Close the month with confidence.
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-[15.5px] text-slate-400">
            Import a statement and see your first suggestions in under five minutes.
          </p>
          <Button asChild size="lg" className="mt-7">
            <Link href="/signup">
              Start free <ArrowRight />
            </Link>
          </Button>
        </Reveal>
      </section>
    </>
  )
}
