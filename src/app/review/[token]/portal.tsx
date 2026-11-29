'use client'

import { formatRelativeTime } from '@/lib/shared'
import { Check, CheckCircle2, MessageSquare, PencilLine, Sparkles } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useRouter } from 'next/navigation'
import { useState, useTransition, type CSSProperties } from 'react'
import { toast } from 'sonner'
import { ChannelChips, StatusBadge } from '@/components/posts/post-bits'
import { PostPreview } from '@/components/posts/post-preview'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, Input, Textarea } from '@/components/ui/input'
import { LocalTime } from '@/components/ui/local-time'
import { Segmented } from '@/components/ui/misc'
import type { PortalData } from '@/lib/data/portal'
import { useStoredValue } from '@/lib/hooks/use-stored-value'
import { CHANNELS } from '@/lib/posts/channels'
import type { PostChannel } from '@/lib/supabase/types'
import { comment, decide } from './actions'

type PortalPost = PortalData['posts'][number]

export function Portal({ token, portal }: { token: string; portal: PortalData }) {
  const [storedName, setStoredName] = useStoredValue('pp-reviewer-name')
  const name = storedName ?? ''
  const pending = portal.posts.filter((p) => p.status === 'client_review')
  const decided = portal.posts.filter((p) => p.status !== 'client_review')
  const accentStyle = portal.agency.accent
    ? ({ '--accent': portal.agency.accent, '--ring': portal.agency.accent } as CSSProperties)
    : undefined

  return (
    <div style={accentStyle} className="bg-background min-h-dvh">
      {portal.agency.is_demo && (
        <div className="bg-ink-900 px-4 py-1.5 text-center text-[12.5px] text-zinc-300">
          <Sparkles className="text-sunbeam-300 mr-1.5 inline size-3.5" /> Demo review link with
          fictional content. Decisions here reset nightly.
        </div>
      )}
      <header className="border-border bg-surface border-b">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-3 px-4 py-4">
          <span
            className="flex size-9 items-center justify-center rounded-lg text-[13px] font-bold text-white"
            style={{ backgroundColor: portal.brand.color }}
            aria-hidden
          >
            {portal.brand.name.slice(0, 1)}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="font-display truncate text-lg font-semibold">
              {portal.brand.name}: content for review
            </h1>
            <p className="text-muted-foreground text-[12.5px]">
              Shared by {portal.agency.name} · link for {portal.link.label}
            </p>
          </div>
          <span className="bg-accent-soft text-accent rounded-full px-3 py-1 text-[12.5px] font-medium">
            {pending.length === 0 ? 'All caught up' : `${pending.length} to review`}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
        <Card className="p-4">
          <Field
            label="Your name"
            htmlFor="reviewer-name"
            hint="Shown to the team next to your approvals and comments. No account needed."
          >
            <Input
              id="reviewer-name"
              value={name}
              onChange={(e) => setStoredName(e.target.value)}
              placeholder="e.g. Maya Chen"
              maxLength={120}
              className="max-w-xs"
              autoComplete="name"
            />
          </Field>
        </Card>

        <AnimatePresence mode="popLayout" initial={false}>
          {pending.map((p) => (
            <motion.div
              key={p.id}
              layout
              exit={{ opacity: 0, x: 40, transition: { duration: 0.25 } }}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <ReviewCard
                token={token}
                post={p}
                brand={portal.brand}
                mediaUrls={portal.mediaUrls}
                name={name}
              />
            </motion.div>
          ))}
        </AnimatePresence>

        {pending.length === 0 && (
          <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}>
            <Card className="flex flex-col items-center gap-2 p-10 text-center">
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 18, delay: 0.1 }}
                className="flex size-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
              >
                <Check className="size-6" />
              </motion.span>
              <h2 className="font-display text-lg font-semibold">Nothing waiting for you</h2>
              <p className="text-muted-foreground text-sm">
                You’ll see new posts here as soon as the team shares them.
              </p>
            </Card>
          </motion.div>
        )}

        {decided.length > 0 && (
          <section>
            <h2 className="text-muted-foreground mb-2 text-[13px] font-medium">
              Recently reviewed
            </h2>
            <ul className="space-y-2">
              {decided.map((p) => (
                <li key={p.id}>
                  <Card className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-medium">{p.title}</span>
                      <span className="text-muted-foreground block text-[12px]">
                        {p.approved_by ? `Approved by ${p.approved_by}` : 'Changes requested'}
                        {p.scheduled_at && (
                          <>
                            {' · '}
                            <LocalTime iso={p.scheduled_at} format="long" />
                          </>
                        )}
                      </span>
                    </span>
                    <ChannelChips channels={p.channels} />
                    <StatusBadge status={p.status} />
                  </Card>
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="text-muted-foreground pt-4 text-center text-[12px]">Powered by PostPilot</p>
      </main>
    </div>
  )
}

function ReviewCard({
  token,
  post,
  brand,
  mediaUrls,
  name,
}: {
  token: string
  post: PortalPost
  brand: PortalData['brand']
  mediaUrls: Record<string, string>
  name: string
}) {
  const router = useRouter()
  const [channel, setChannel] = useState<PostChannel>(post.channels[0] ?? 'instagram')
  const [mode, setMode] = useState<'idle' | 'changes' | 'comment'>('idle')
  const [text, setText] = useState('')
  const [isPending, startTransition] = useTransition()
  const needsName = !name.trim()

  function send(kind: 'approve' | 'changes' | 'comment') {
    if (needsName) return void toast.error('Add your name at the top first.')
    startTransition(async () => {
      const result =
        kind === 'comment'
          ? await comment(token, { postId: post.id, name, body: text })
          : await decide(token, {
              postId: post.id,
              revision: post.revision,
              approve: kind === 'approve',
              name,
              comment: text,
            })
      if (!result.ok) {
        toast.error(result.error)
        if (/updated after you opened it/i.test(result.error)) router.refresh()
        return
      }
      toast.success(
        kind === 'approve'
          ? 'Approved. Thank you!'
          : kind === 'changes'
            ? 'Sent to the team'
            : 'Comment sent',
      )
      setText('')
      setMode('idle')
      router.refresh()
    })
  }

  return (
    <Card className="overflow-hidden">
      <div className="border-border flex flex-wrap items-center gap-2 border-b px-4 py-3">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[15px] font-semibold">{post.title}</h2>
          <p className="text-muted-foreground text-[12.5px]">
            {post.scheduled_at ? (
              <>
                Planned for <LocalTime iso={post.scheduled_at} format="long" />
              </>
            ) : (
              'Date to be confirmed'
            )}
          </p>
        </div>
        {post.channels.length > 1 && (
          <Segmented
            value={channel}
            onChange={(v) => setChannel(v as PostChannel)}
            options={post.channels.map((c) => ({ value: c, label: CHANNELS[c].label }))}
            aria-label={`Preview channel for ${post.title}`}
          />
        )}
      </div>
      <div className="grid gap-5 p-4 md:grid-cols-[minmax(0,1fr)_260px]">
        <div className="mx-auto w-full max-w-sm">
          <PostPreview
            channel={channel}
            brandName={brand.name}
            brandColor={brand.color}
            caption={post.caption}
            mediaUrls={post.media_paths
              .map((p) => mediaUrls[p])
              .filter((u): u is string => Boolean(u))}
            scheduledAt={post.scheduled_at}
          />
        </div>
        <div className="space-y-4">
          {post.comments.length > 0 && (
            <ul className="space-y-2.5 text-[13px]">
              {post.comments.map((c, i) => (
                <li key={i}>
                  <span className="font-medium">{c.author_name}</span>
                  {!c.is_client && <span className="text-muted-foreground"> · team</span>}
                  <span className="text-muted-foreground">
                    {' '}
                    · {formatRelativeTime(c.created_at)}
                  </span>
                  <p className="mt-0.5 whitespace-pre-wrap">{c.body}</p>
                </li>
              ))}
            </ul>
          )}
          {mode === 'idle' ? (
            <div className="grid gap-2">
              <Button onClick={() => send('approve')} isLoading={isPending}>
                <CheckCircle2 /> Approve
              </Button>
              <Button variant="secondary" disabled={isPending} onClick={() => setMode('changes')}>
                <PencilLine /> Request changes
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={isPending}
                onClick={() => setMode('comment')}
              >
                <MessageSquare /> Just comment
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              <label htmlFor={`text-${post.id}`} className="text-[13px] font-medium">
                {mode === 'changes' ? 'What should change?' : 'Your comment'}
              </label>
              <Textarea
                id={`text-${post.id}`}
                rows={4}
                autoFocus
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={!text.trim()}
                  isLoading={isPending}
                  onClick={() => send(mode)}
                >
                  {mode === 'changes' ? 'Send changes' : 'Send comment'}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setMode('idle')}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}
