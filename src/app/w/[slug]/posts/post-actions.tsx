'use client'

import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  RotateCcw,
  Send,
  Trash2,
  Undo2,
  XCircle,
} from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { StatusBadge } from '@/components/posts/post-bits'
import { Button } from '@/components/ui/button'
import {
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from '@/components/ui/dialog'
import { Field, Input, Textarea } from '@/components/ui/input'
import { STATUS_META, type PostAction } from '@/lib/posts/status'
import type { PostStatus } from '@/lib/supabase/types'
import { deletePost, markPublished, publishNow, transitionPost } from './actions'

export interface Workflow {
  status: PostStatus
  actions: PostAction[]
  publishError: string | null
  publishedUrl: string | null
  requiresInternal: boolean
}

export function PostActionBar({
  slug,
  postId,
  workflow,
  isDirty,
  saveThen,
}: {
  slug: string
  postId: string
  workflow: Workflow
  isDirty: boolean
  saveThen: (next: () => void) => void
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [dialog, setDialog] = useState<'reject' | 'publish' | null>(null)
  const [note, setNote] = useState('')
  const [url, setUrl] = useState('')
  const has = (a: PostAction) => workflow.actions.includes(a)

  function run(label: string, fn: () => Promise<{ ok: boolean; error?: string }>) {
    startTransition(async () => {
      const result = await fn()
      if (!result.ok) return void toast.error(result.error ?? 'Something went wrong.')
      toast.success(label)
      setDialog(null)
      setNote('')
      router.refresh()
    })
  }

  const submit = () =>
    saveThen(() =>
      run(
        workflow.requiresInternal ? 'Sent for internal review' : 'Sent to the client for approval',
        () => transitionPost(slug, postId, 'submit'),
      ),
    )

  return (
    <div className="border-border bg-surface flex flex-wrap items-center gap-2 rounded-xl border px-4 py-3">
      <StatusBadge status={workflow.status} />
      <span className="text-muted-foreground mr-auto hidden text-[12.5px] sm:inline">
        {STATUS_META[workflow.status].description}
      </span>
      {workflow.publishedUrl && (
        <a
          href={workflow.publishedUrl}
          target="_blank"
          rel="noreferrer"
          className="text-accent inline-flex items-center gap-1 text-[13px] hover:underline"
        >
          View live post <ExternalLink className="size-3.5" />
        </a>
      )}
      {isDirty && (
        <span className="text-[12px] text-amber-700 dark:text-amber-300">Unsaved changes</span>
      )}

      {has('withdraw') && (
        <Button
          size="sm"
          variant="ghost"
          disabled={isPending}
          onClick={() => run('Moved back to draft', () => transitionPost(slug, postId, 'withdraw'))}
        >
          <Undo2 /> Back to draft
        </Button>
      )}
      {has('reject_internal') && (
        <Button
          size="sm"
          variant="secondary"
          disabled={isPending}
          onClick={() => setDialog('reject')}
        >
          <XCircle /> Request changes
        </Button>
      )}
      {has('approve_internal') && (
        <Button
          size="sm"
          disabled={isPending}
          onClick={() =>
            run('Signed off and sent to the client', () =>
              transitionPost(slug, postId, 'approve_internal'),
            )
          }
        >
          <CheckCircle2 /> Sign off & send to client
        </Button>
      )}
      {has('submit') && (
        <Button size="sm" isLoading={isPending} onClick={submit}>
          <Send /> {workflow.status === 'changes_requested' ? 'Resubmit' : 'Submit for approval'}
        </Button>
      )}
      {has('mark_published') && (
        <Button
          size="sm"
          variant="secondary"
          disabled={isPending}
          onClick={() => setDialog('publish')}
        >
          <CheckCircle2 /> Mark as published
        </Button>
      )}
      {has('publish_now') && (
        <Button
          size="sm"
          isLoading={isPending}
          onClick={() =>
            startTransition(async () => {
              const r = await publishNow(slug, postId)
              if (!r.ok) toast.error(r.error)
              else if (r.data.status === 'sent') toast.success('Delivered to the webhook')
              else toast.warning(`Delivery failed, will retry automatically: ${r.data.error ?? ''}`)
              router.refresh()
            })
          }
        >
          {workflow.publishError ? <RotateCcw /> : <Send />}{' '}
          {workflow.publishError ? 'Retry publish' : 'Publish now'}
        </Button>
      )}
      {has('delete') && (
        <ConfirmDialog
          trigger={
            <Button size="icon-sm" variant="ghost" aria-label="Delete post">
              <Trash2 />
            </Button>
          }
          title="Delete this post?"
          description="The post, its comments, history and images are removed permanently."
          confirmLabel="Delete post"
          isPending={isPending}
          onConfirm={() =>
            startTransition(async () => {
              const r = await deletePost(slug, postId)
              if (!r.ok) return void toast.error(r.error)
              toast.success('Post deleted')
              router.push(`/w/${slug}/posts`)
            })
          }
        />
      )}

      {workflow.publishError && (
        <p
          className="flex w-full items-start gap-2 rounded-md bg-red-50 px-3 py-2 text-[12.5px] text-red-700 dark:bg-red-500/10 dark:text-red-300"
          role="alert"
        >
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> Last publish attempt failed:{' '}
          {workflow.publishError}
        </p>
      )}

      <Dialog open={dialog === 'reject'} onOpenChange={(o) => setDialog(o ? 'reject' : null)}>
        <DialogContent>
          <DialogHeader
            title="Request changes"
            description="This note is internal; the client won’t see it."
          />
          <Field label="What needs to change?" htmlFor="reject-note">
            <Textarea
              id="reject-note"
              rows={4}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setDialog(null)}>
              Cancel
            </Button>
            <Button
              disabled={!note.trim()}
              isLoading={isPending}
              onClick={() =>
                run('Changes requested', () =>
                  transitionPost(slug, postId, 'reject_internal', note),
                )
              }
            >
              Send back
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === 'publish'} onOpenChange={(o) => setDialog(o ? 'publish' : null)}>
        <DialogContent>
          <DialogHeader
            title="Mark as published"
            description="Use this when the post was published outside PostPilot. Adding the link lets analytics imports match it."
          />
          <Field label="Link to the live post (optional)" htmlFor="live-url">
            <Input
              id="live-url"
              type="url"
              placeholder="https://…"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setDialog(null)}>
              Cancel
            </Button>
            <Button
              isLoading={isPending}
              onClick={() => run('Marked as published', () => markPublished(slug, postId, url))}
            >
              Mark published
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
