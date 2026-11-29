'use client'

import { formatRelativeTime } from '@/lib/shared'
import { Lock, MessageSquare } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { StatusBadge } from '@/components/posts/post-bits'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/input'
import { Avatar, Switch } from '@/components/ui/misc'
import type { PostComment, PostEvent, PublishJob } from '@/lib/supabase/types'
import { cn } from '@/lib/utils'
import { addComment } from './actions'

const JOB_LABEL: Record<PublishJob['status'], string> = {
  queued: 'Queued',
  running: 'Sending',
  succeeded: 'Delivered',
  failed: 'Retrying',
  dead: 'Failed',
}

export function PostActivity({
  slug,
  postId,
  comments,
  events,
  jobs,
}: {
  slug: string
  postId: string
  comments: PostComment[]
  events: PostEvent[]
  jobs: PublishJob[]
}) {
  const router = useRouter()
  const [body, setBody] = useState('')
  const [isInternal, setIsInternal] = useState(false)
  const [isPending, startTransition] = useTransition()

  function post() {
    startTransition(async () => {
      const r = await addComment(slug, postId, { body, isInternal })
      if (!r.ok) return void toast.error(r.error)
      setBody('')
      router.refresh()
    })
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="size-4" /> Comments
          </CardTitle>
        </CardHeader>
        <ul className="space-y-4 px-5 pb-4">
          {comments.length === 0 && (
            <li className="text-muted-foreground text-[13px]">No comments yet.</li>
          )}
          {comments.map((c) => (
            <li key={c.id} className="flex gap-3">
              <Avatar name={c.author_name} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-1.5 text-[12.5px]">
                  <span className="font-medium">{c.author_name}</span>
                  {c.is_client && <Badge tone="blue">Client</Badge>}
                  {c.is_internal && (
                    <Badge tone="violet">
                      <Lock /> Internal
                    </Badge>
                  )}
                  <span className="text-muted-foreground">{formatRelativeTime(c.created_at)}</span>
                </p>
                <p
                  className={cn(
                    'mt-1 text-[13.5px] whitespace-pre-wrap',
                    c.is_internal && 'text-muted-foreground',
                  )}
                >
                  {c.body}
                </p>
              </div>
            </li>
          ))}
        </ul>
        <div className="border-border space-y-3 border-t p-4">
          <label htmlFor="comment-body" className="sr-only">
            Add a comment
          </label>
          <Textarea
            id="comment-body"
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={
              isInternal
                ? 'Internal note: the client won’t see this…'
                : 'Comment (visible to the client in the portal)…'
            }
          />
          <div className="flex items-center justify-between gap-3">
            <label className="text-muted-foreground flex items-center gap-2 text-[12.5px]">
              <Switch
                checked={isInternal}
                onCheckedChange={setIsInternal}
                aria-label="Internal note"
              />
              Internal note
            </label>
            <Button size="sm" disabled={!body.trim()} isLoading={isPending} onClick={post}>
              Comment
            </Button>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>History</CardTitle>
        </CardHeader>
        <ol className="relative mx-5 mb-5 space-y-4 border-l border-dashed pl-5">
          {events.length === 0 && (
            <li className="text-muted-foreground text-[13px]">Created as a draft.</li>
          )}
          {events.map((e) => (
            <li key={e.id} className="relative">
              <span
                className="bg-surface border-border-strong absolute top-1 -left-[25px] size-2.5 rounded-full border-2"
                aria-hidden
              />
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusBadge status={e.to_status} />
                <span className="text-muted-foreground text-[12px]">
                  {formatRelativeTime(e.created_at)}
                </span>
              </div>
              <p className="mt-1 text-[12.5px]">
                by <span className="font-medium">{e.actor_name || 'Someone'}</span>
              </p>
              {e.note && <p className="text-muted-foreground mt-0.5 text-[12.5px]">“{e.note}”</p>}
            </li>
          ))}
          {jobs.map((j) => (
            <li key={j.id} className="relative">
              <span
                className="bg-surface border-border-strong absolute top-1 -left-[25px] size-2.5 rounded-full border-2"
                aria-hidden
              />
              <p className="text-[12.5px]">
                Webhook delivery: <span className="font-medium">{JOB_LABEL[j.status]}</span> ·{' '}
                {j.attempts} attempt{j.attempts === 1 ? '' : 's'}
                {j.response_status ? ` · HTTP ${j.response_status}` : ''}
              </p>
              {j.last_error && (
                <p className="text-[12px] text-red-600 dark:text-red-400">{j.last_error}</p>
              )}
            </li>
          ))}
        </ol>
      </Card>
    </div>
  )
}
