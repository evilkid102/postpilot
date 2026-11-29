'use client'

import { formatRelativeTime } from '@/lib/shared'
import { Archive, ArchiveRestore, Check, Copy, Link2, Pencil, Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Controller } from 'react-hook-form'
import { toast } from 'sonner'
import { FormError } from '@/app/(auth)/form-parts'
import { ChannelPicker } from '@/components/posts/post-bits'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  ConfirmDialog,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Field, Input, Textarea } from '@/components/ui/input'
import { Switch } from '@/components/ui/misc'
import { useActionForm } from '@/lib/hooks/use-action-form'
import { brandSchema, type BrandValues } from '@/lib/validation'
import {
  createBrand,
  createReviewLink,
  revokeReviewLink,
  setBrandArchived,
  updateBrand,
} from './actions'

const SWATCHES = [
  '#3156F5',
  '#1F8A5B',
  '#E2532D',
  '#8B5CF6',
  '#0EA5E9',
  '#DB2777',
  '#CA8A04',
  '#18181B',
]
const DEFAULTS: BrandValues = {
  name: '',
  color: '#3156F5',
  voice: '',
  defaultChannels: ['instagram', 'linkedin'],
  requireInternalApproval: false,
}

export function BrandDialog({
  slug,
  brand,
  canUseInternalApproval,
  openInitially = false,
}: {
  slug: string
  brand?: { id: string; values: BrandValues }
  canUseInternalApproval: boolean
  openInitially?: boolean
}) {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(openInitially)
  const isEdit = Boolean(brand)
  const { form, onSubmit, formError, isPending } = useActionForm({
    schema: brandSchema,
    defaultValues: brand?.values ?? DEFAULTS,
    action: (values) => (brand ? updateBrand(slug, brand.id, values) : createBrand(slug, values)),
    onSuccess: () => {
      toast.success(isEdit ? 'Client updated' : 'Client added')
      setIsOpen(false)
      if (!isEdit) form.reset(DEFAULTS)
      router.refresh()
    },
  })
  const { errors } = form.formState
  const color = form.watch('color')

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {isEdit ? (
          <Button size="sm" variant="ghost">
            <Pencil /> Edit
          </Button>
        ) : (
          <Button>
            <Plus /> Add client
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader
          title={isEdit ? 'Edit client' : 'Add a client brand'}
          description="The colour tags their posts on the calendar. The voice guides AI drafting."
        />
        <FormError message={formError} />
        <form onSubmit={onSubmit} noValidate className="grid gap-4">
          <Field label="Client name" htmlFor="b-name" error={errors.name?.message}>
            <Input id="b-name" autoFocus aria-invalid={!!errors.name} {...form.register('name')} />
          </Field>
          <Field label="Colour" htmlFor="b-color" error={errors.color?.message}>
            <div className="flex flex-wrap items-center gap-2">
              {SWATCHES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => form.setValue('color', s, { shouldDirty: true })}
                  className="ring-offset-surface relative size-7 rounded-full ring-offset-2 transition-transform hover:scale-110 data-[on=true]:ring-2 data-[on=true]:ring-zinc-900 dark:data-[on=true]:ring-white"
                  style={{ backgroundColor: s }}
                  data-on={color?.toUpperCase() === s}
                  aria-label={`Use colour ${s}`}
                >
                  {color?.toUpperCase() === s && (
                    <Check className="absolute inset-0 m-auto size-3.5 text-white" />
                  )}
                </button>
              ))}
              <Input
                id="b-color"
                className="money ml-1 h-8 w-28 uppercase"
                {...form.register('color')}
              />
            </div>
          </Field>
          <Field
            label="Brand voice"
            htmlFor="b-voice"
            error={errors.voice?.message}
            hint="Tone, words to use or avoid, emoji policy. Used for AI drafts and rewrites."
          >
            <Textarea id="b-voice" rows={3} {...form.register('voice')} />
          </Field>
          <Field
            label="Default channels"
            htmlFor="b-ch-instagram"
            error={errors.defaultChannels?.message}
          >
            <Controller
              control={form.control}
              name="defaultChannels"
              render={({ field }) => (
                <ChannelPicker
                  value={field.value ?? []}
                  onChange={field.onChange}
                  idPrefix="b-ch"
                />
              )}
            />
          </Field>
          <label className="border-border flex items-start gap-3 rounded-lg border p-3">
            <Controller
              control={form.control}
              name="requireInternalApproval"
              render={({ field }) => (
                <Switch
                  checked={!!field.value}
                  onCheckedChange={field.onChange}
                  disabled={!canUseInternalApproval && !field.value}
                  aria-label="Require internal sign-off"
                />
              )}
            />
            <span className="text-[13px]">
              <span className="font-medium">Internal sign-off first</span>
              <span className="text-muted-foreground block text-[12.5px]">
                An owner or admin approves posts before the client sees them.
                {!canUseInternalApproval && ' Available on the Business plan.'}
              </span>
            </span>
          </label>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isPending}>
              {isEdit ? 'Save' : 'Add client'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function ArchiveToggle({
  slug,
  brandId,
  name,
  isArchived,
}: {
  slug: string
  brandId: string
  name: string
  isArchived: boolean
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const run = () =>
    startTransition(async () => {
      const r = await setBrandArchived(slug, brandId, !isArchived)
      if (!r.ok) return void toast.error(r.error)
      toast.success(isArchived ? `${name} restored` : `${name} archived`)
      router.refresh()
    })
  if (isArchived)
    return (
      <Button size="sm" variant="ghost" onClick={run} isLoading={isPending}>
        <ArchiveRestore /> Restore
      </Button>
    )
  return (
    <ConfirmDialog
      trigger={
        <Button size="icon-sm" variant="ghost" aria-label={`Archive ${name}`}>
          <Archive />
        </Button>
      }
      title={`Archive ${name}?`}
      description="Archived clients are hidden from the calendar and don’t count toward your plan’s limit. Posts are kept and you can restore the client at any time."
      confirmLabel="Archive"
      isDestructive={false}
      isPending={isPending}
      onConfirm={run}
    />
  )
}

export interface LinkRow {
  id: string
  label: string
  expiresAt: string
  revokedAt: string | null
  lastUsedAt: string | null
}

export function ReviewLinks({
  slug,
  brandId,
  brandName,
  links,
}: {
  slug: string
  brandId: string
  brandName: string
  links: LinkRow[]
}) {
  const router = useRouter()
  const [label, setLabel] = useState('')
  const [days, setDays] = useState(30)
  const [created, setCreated] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const active = links.filter((l) => !l.revokedAt && new Date(l.expiresAt) > new Date())

  function create() {
    startTransition(async () => {
      const r = await createReviewLink(slug, brandId, { label, days })
      if (!r.ok) return void toast.error(r.error)
      setCreated(r.data.url)
      setLabel('')
      router.refresh()
    })
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url)
      toast.success('Link copied')
    } catch {
      toast.error('Copy failed. Select the link and copy it manually.')
    }
  }

  return (
    <Dialog onOpenChange={(o) => !o && setCreated(null)}>
      <DialogTrigger asChild>
        <Button size="sm" variant="secondary">
          <Link2 /> Review links {active.length > 0 && <Badge tone="accent">{active.length}</Badge>}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader
          title={`Review links for ${brandName}`}
          description="Anyone with a link can see this client’s posts that are in review, and approve or comment. No account needed. Revoke a link any time."
        />
        {created ? (
          <div className="border-signal-200 bg-signal-50 dark:border-signal-800 dark:bg-signal-500/10 space-y-2 rounded-lg border p-3">
            <p className="text-[13px] font-medium">
              Copy this link now. For security it won’t be shown again.
            </p>
            <div className="flex gap-2">
              <Input
                readOnly
                value={created}
                aria-label="New review link"
                onFocus={(e) => e.currentTarget.select()}
                className="money text-[12px]"
              />
              <Button
                size="icon"
                variant="secondary"
                onClick={() => copy(created)}
                aria-label="Copy link"
              >
                <Copy />
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-[1fr_110px_auto] sm:items-end">
            <Field label="Who is it for?" htmlFor="rl-label">
              <Input
                id="rl-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Maya (marketing lead)"
              />
            </Field>
            <Field label="Valid for (days)" htmlFor="rl-days">
              <Input
                id="rl-days"
                type="number"
                min={1}
                max={365}
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
              />
            </Field>
            <Button onClick={create} disabled={!label.trim()} isLoading={isPending}>
              Create link
            </Button>
          </div>
        )}
        <ul className="divide-border mt-2 divide-y text-[13px]">
          {links.length === 0 && <li className="text-muted-foreground py-2">No links yet.</li>}
          {links.map((l) => {
            const isExpired = new Date(l.expiresAt) <= new Date()
            return (
              <li key={l.id} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{l.label}</span>
                  <span className="text-muted-foreground block text-[12px]">
                    {l.revokedAt
                      ? 'Revoked'
                      : isExpired
                        ? 'Expired'
                        : `Expires ${formatRelativeTime(l.expiresAt)}`}
                    {l.lastUsedAt
                      ? ` · last opened ${formatRelativeTime(l.lastUsedAt)}`
                      : ' · not opened yet'}
                  </span>
                </span>
                {!l.revokedAt && !isExpired && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      startTransition(async () => {
                        const r = await revokeReviewLink(slug, l.id)
                        if (!r.ok) return void toast.error(r.error)
                        toast.success('Link revoked')
                        router.refresh()
                      })
                    }
                  >
                    Revoke
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
        <DialogFooter>
          <p className="text-muted-foreground mr-auto text-[12px]">
            Internal notes are never shown in the portal.
          </p>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
