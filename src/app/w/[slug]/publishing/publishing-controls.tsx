'use client'

import { Copy, KeyRound, PauseCircle, PlayCircle, RotateCcw, Trash2, Zap } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Field, Input } from '@/components/ui/input'
import {
  deleteConnection,
  retryJob,
  rotateSecret,
  saveConnection,
  sendTestEvent,
  setConnectionActive,
} from './actions'

function SecretNotice({ secret }: { secret: string }) {
  return (
    <div className="border-signal-200 bg-signal-50 dark:border-signal-800 dark:bg-signal-500/10 space-y-2 rounded-lg border p-3">
      <p className="text-[13px] font-medium">
        Signing secret: copy it now, it won’t be shown again.
      </p>
      <div className="flex gap-2">
        <Input
          readOnly
          value={secret}
          aria-label="Signing secret"
          className="money text-[12px]"
          onFocus={(e) => e.currentTarget.select()}
        />
        <Button
          size="icon"
          variant="secondary"
          aria-label="Copy secret"
          onClick={() =>
            navigator.clipboard.writeText(secret).then(
              () => toast.success('Copied'),
              () => toast.error('Copy failed'),
            )
          }
        >
          <Copy />
        </Button>
      </div>
      <p className="text-muted-foreground text-[12px]">
        Use it to verify the X-PostPilot-Signature header (see the docs).
      </p>
    </div>
  )
}

export function ConnectionDialog({
  slug,
  brandId,
  brandName,
  currentUrl,
}: {
  slug: string
  brandId: string
  brandName: string
  currentUrl?: string
}) {
  const router = useRouter()
  const [url, setUrl] = useState(currentUrl ?? '')
  const [error, setError] = useState<string | null>(null)
  const [secret, setSecret] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  return (
    <Dialog onOpenChange={(o) => !o && setSecret(null)}>
      <DialogTrigger asChild>
        <Button size="sm" variant={currentUrl ? 'ghost' : 'primary'}>
          {currentUrl ? 'Change URL' : 'Connect webhook'}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader
          title={`Webhook for ${brandName}`}
          description="Approved posts are POSTed here as JSON at their scheduled time, signed with HMAC-SHA256."
        />
        {secret ? (
          <SecretNotice secret={secret} />
        ) : (
          <Field
            label="Endpoint URL"
            htmlFor="wh-url"
            error={error ?? undefined}
            hint="e.g. a Zapier “Catch Hook”, Make custom webhook, n8n Webhook node, or your own API."
          >
            <Input
              id="wh-url"
              type="url"
              placeholder="https://hooks.zapier.com/hooks/catch/…"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </Field>
        )}
        <DialogFooter>
          {!secret && (
            <Button
              isLoading={isPending}
              disabled={!url.trim()}
              onClick={() =>
                startTransition(async () => {
                  setError(null)
                  const r = await saveConnection(slug, brandId, { url })
                  if (!r.ok) return void setError(r.fieldErrors?.url ?? r.error)
                  router.refresh()
                  if (r.data.secret) setSecret(r.data.secret)
                  else toast.success('Webhook URL updated')
                })
              }
            >
              Save
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ConnectionActions({
  slug,
  connectionId,
  isActive,
}: {
  slug: string
  connectionId: string
  isActive: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [secret, setSecret] = useState<string | null>(null)
  const act = (fn: () => Promise<{ ok: boolean; error?: string }>, success: string) =>
    startTransition(async () => {
      const r = await fn()
      if (!r.ok) return void toast.error(r.error)
      toast.success(success)
      router.refresh()
    })
  return (
    <div className="flex flex-wrap items-center gap-1">
      <Button
        size="sm"
        variant="secondary"
        disabled={isPending}
        onClick={() => act(() => sendTestEvent(slug, connectionId), 'Test event delivered')}
      >
        <Zap /> Send test
      </Button>
      <Button
        size="sm"
        variant="ghost"
        disabled={isPending}
        onClick={() =>
          act(
            () => setConnectionActive(slug, connectionId, !isActive),
            isActive ? 'Paused' : 'Resumed',
          )
        }
      >
        {isActive ? <PauseCircle /> : <PlayCircle />} {isActive ? 'Pause' : 'Resume'}
      </Button>
      <ConfirmDialog
        trigger={
          <Button size="sm" variant="ghost" disabled={isPending}>
            <KeyRound /> Rotate secret
          </Button>
        }
        title="Rotate the signing secret?"
        description="Deliveries are signed with the new secret immediately. Update your receiver right away or it will reject them."
        confirmLabel="Rotate"
        isDestructive={false}
        isPending={isPending}
        onConfirm={() =>
          startTransition(async () => {
            const r = await rotateSecret(slug, connectionId)
            if (!r.ok) return void toast.error(r.error)
            setSecret(r.data.secret)
          })
        }
      />
      <ConfirmDialog
        trigger={
          <Button size="icon-sm" variant="ghost" aria-label="Remove webhook" disabled={isPending}>
            <Trash2 />
          </Button>
        }
        title="Remove this webhook?"
        description="Approved posts for this client will no longer be sent automatically. Delivery history is deleted."
        confirmLabel="Remove"
        isPending={isPending}
        onConfirm={() => act(() => deleteConnection(slug, connectionId), 'Webhook removed')}
      />
      <Dialog open={secret !== null} onOpenChange={(o) => !o && setSecret(null)}>
        <DialogContent>
          <DialogHeader title="New signing secret" />
          {secret && <SecretNotice secret={secret} />}
        </DialogContent>
      </Dialog>
    </div>
  )
}

export function RetryJobButton({ slug, jobId }: { slug: string; jobId: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  return (
    <Button
      size="sm"
      variant="secondary"
      isLoading={isPending}
      onClick={() =>
        startTransition(async () => {
          const r = await retryJob(slug, jobId)
          if (r.ok) toast.success('Delivered')
          else toast.error(r.error)
          router.refresh()
        })
      }
    >
      <RotateCcw /> Retry
    </Button>
  )
}
