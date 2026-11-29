import Link from 'next/link'
import { cn } from '@/lib/utils'

/** Reconly mark: two ledger columns joined by a tick, i.e. "matched". */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('size-7', className)}>
      <rect width="32" height="32" rx="8" className="fill-ledger-600" />
      <rect x="8" y="8" width="5" height="16" rx="1.5" className="fill-white/35" />
      <rect x="19" y="8" width="5" height="16" rx="1.5" className="fill-white/35" />
      <path
        d="M9.5 16.5 14 21l8.5-10"
        fill="none"
        className="stroke-white"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function Logo({
  href = '/',
  className,
  inverted,
}: {
  href?: string
  className?: string
  inverted?: boolean
}) {
  return (
    <Link
      href={href}
      className={cn('inline-flex items-center gap-2', className)}
      aria-label="Reconly home"
    >
      <LogoMark />
      <span
        className={cn(
          'text-[17px] font-semibold tracking-tight',
          inverted ? 'text-white' : 'text-foreground',
        )}
      >
        Reconly
      </span>
    </Link>
  )
}
