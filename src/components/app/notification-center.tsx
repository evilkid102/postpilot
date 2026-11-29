'use client'

import { formatRelativeTime } from '@/lib/shared'
import { Bell, BellOff } from 'lucide-react'
import { useState } from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/menu'
import { useStoredValue } from '@/lib/hooks/use-stored-value'

export interface NotificationItem {
  id: number
  action: string
  createdAt: string
  metadata: Record<string, unknown>
}

const SEEN_KEY = 'pp-notifications-seen'

const quoted = (m: Record<string, unknown>) => (m.title ? `“${String(m.title)}”` : 'A post')

const ACTION_LABELS: Record<string, (m: Record<string, unknown>) => string> = {
  'post.client_approved': (m) => `${String(m.reviewer ?? 'The client')} approved ${quoted(m)}`,
  'post.changes_requested': (m) =>
    `${String(m.reviewer ?? 'The client')} asked for changes to ${quoted(m)}`,
  'post.client_commented': (m) => `${String(m.reviewer ?? 'The client')} commented on ${quoted(m)}`,
  'post.submitted': (m) => `${quoted(m)} was sent for review`,
  'post.published': (m) => `${quoted(m)} was published`,
  'publish.failed': (m) => `Publishing ${quoted(m)} failed: ${String(m.error ?? 'see Publishing')}`,
  'publish.retried': (m) => `Publishing ${quoted(m)} was retried`,
  'metrics.imported': (m) => `${String(m.rows ?? 0)} analytics rows imported`,
  'review_link.created': (m) => `Review link created for ${String(m.label ?? 'a client')}`,
  'ai.drafted': (m) => `${String(m.count ?? 0)} drafts generated from a brief`,
  'member.joined': () => 'A new teammate joined the agency',
  'member.invited': (m) => `${String(m.email ?? 'Someone')} was invited`,
  'workspace.created': () => 'Workspace created',
}

function describe(item: NotificationItem): string {
  return ACTION_LABELS[item.action]?.(item.metadata) ?? item.action.replace('.', ' ')
}

/** Recent teammate activity from the audit log, with unread state stored per browser. */
export function NotificationCenter({ items, slug }: { items: NotificationItem[]; slug: string }) {
  const [stored, setStored] = useStoredValue(`${SEEN_KEY}:${slug}`)
  // While the panel is open, keep showing the pre-open unread markers so they don't vanish instantly.
  const [shownSince, setShownSince] = useState<number | null>(null)
  const lastSeen = shownSince ?? Number(stored ?? 0)

  const unread =
    lastSeen === null ? 0 : items.filter((i) => new Date(i.createdAt).getTime() > lastSeen).length

  function markSeen(open: boolean) {
    if (open) {
      setShownSince(lastSeen ?? 0)
      setStored(String(Date.now()))
    } else {
      setShownSince(null)
    }
  }

  return (
    <Popover onOpenChange={markSeen}>
      <PopoverTrigger
        className="text-muted-foreground hover:bg-surface-muted hover:text-foreground relative flex size-8 items-center justify-center rounded-md transition-colors"
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
      >
        <Bell className="size-4" />
        {unread > 0 && (
          <span className="bg-accent ring-surface absolute top-1.5 right-1.5 size-2 rounded-full ring-2" />
        )}
      </PopoverTrigger>
      <PopoverContent className="w-80">
        <div className="border-border border-b px-4 py-3 text-sm font-semibold">Activity</div>
        {items.length === 0 ? (
          <div className="text-muted-foreground flex flex-col items-center px-6 py-10 text-center text-[13px]">
            <BellOff className="mb-2 size-5" /> Nothing new from your team yet.
          </div>
        ) : (
          <ul className="max-h-96 overflow-y-auto py-1">
            {items.map((item) => {
              const isUnread = lastSeen !== null && new Date(item.createdAt).getTime() > lastSeen
              return (
                <li key={item.id} className="flex gap-3 px-4 py-2.5 text-[13px]">
                  <span
                    className={`mt-1.5 size-1.5 shrink-0 rounded-full ${isUnread ? 'bg-accent' : 'bg-transparent'}`}
                  />
                  <span className="min-w-0">
                    <span className="block">{describe(item)}</span>
                    <span className="text-muted-foreground text-[12px]">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  )
}
