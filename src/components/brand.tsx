import Link from 'next/link'
import { cn } from '@/lib/utils'

/** PostPilot mark: a paper plane leaving a rounded square, with a Sunbeam spark. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn('size-7', className)}>
      <rect width="32" height="32" rx="9" className="fill-signal-600" />
      <path
        d="M8 16.2 23.5 9.2l-4.6 14.4-3.9-5.2-7-2.2Z"
        className="fill-white"
        strokeLinejoin="round"
      />
      <path
        d="m15 18.4 8.5-9.2"
        className="stroke-signal-600"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="24.5" cy="23.5" r="2.6" className="fill-sunbeam-400" />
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
      aria-label="PostPilot home"
    >
      <LogoMark />
      <span
        className={cn(
          'font-display text-[18px] font-bold tracking-tight',
          inverted ? 'text-white' : 'text-foreground',
        )}
      >
        PostPilot
      </span>
    </Link>
  )
}
