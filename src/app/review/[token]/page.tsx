import { LinkIcon } from 'lucide-react'
import type { Metadata } from 'next'
import { Logo } from '@/components/brand'
import { getPortal } from '@/lib/data/portal'
import { Portal } from './portal'

export const metadata: Metadata = {
  title: 'Review content',
  robots: { index: false, follow: false },
}

export default async function ReviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const portal = await getPortal(token)

  if (!portal)
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        <span className="bg-surface-muted flex size-12 items-center justify-center rounded-full">
          <LinkIcon className="text-muted-foreground size-5" />
        </span>
        <h1 className="font-display text-2xl font-semibold">This review link isn’t active</h1>
        <p className="text-muted-foreground max-w-sm text-sm">
          It may have expired or been revoked. Ask the person who sent it for a new link.
        </p>
        <Logo className="mt-6 opacity-70" />
      </main>
    )

  return <Portal token={token} portal={portal} />
}
