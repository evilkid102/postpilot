'use client'

import { Archive, ArchiveRestore, Pencil, Plus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { FormError } from '@/app/(auth)/form-parts'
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
import { useActionForm } from '@/lib/hooks/use-action-form'
import { entitySchema, type EntityValues } from '@/lib/validation'
import { createEntity, setEntityArchived, updateEntity } from './actions'

const DEFAULTS: EntityValues = {
  name: '',
  currency: 'USD',
  amountTolerance: 2,
  amountTolerancePct: 0,
  daysBeforeInvoice: 7,
  daysAfterDue: 45,
}

export function EntityDialog({
  slug,
  entity,
  openInitially = false,
}: {
  slug: string
  entity?: { id: string; values: EntityValues }
  openInitially?: boolean
}) {
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(openInitially)
  const isEdit = Boolean(entity)
  const { form, onSubmit, formError, isPending } = useActionForm({
    schema: entitySchema,
    defaultValues: entity?.values ?? DEFAULTS,
    action: (values) =>
      entity ? updateEntity(slug, entity.id, values) : createEntity(slug, values),
    onSuccess: ({ id }) => {
      toast.success(isEdit ? 'Client updated' : 'Client added')
      setIsOpen(false)
      if (!isEdit) router.push(`/w/${slug}/c/${id}/transactions/import`)
      else router.refresh()
    },
  })
  const { errors } = form.formState

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {isEdit ? (
          <Button size="sm" variant="ghost">
            <Pencil /> Settings
          </Button>
        ) : (
          <Button>
            <Plus /> Add client
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader
          title={isEdit ? 'Client settings' : 'Add client'}
          description="Matching rules decide how strict suggestions are. Defaults suit most small businesses."
        />
        <FormError message={formError} />
        <form onSubmit={onSubmit} noValidate className="grid gap-4">
          <div className="grid grid-cols-[1fr_110px] gap-4">
            <Field label="Client name" htmlFor="e-name" error={errors.name?.message}>
              <Input
                id="e-name"
                autoFocus
                aria-invalid={!!errors.name}
                {...form.register('name')}
              />
            </Field>
            <Field label="Currency" htmlFor="e-currency" error={errors.currency?.message}>
              <Input
                id="e-currency"
                maxLength={3}
                className="uppercase"
                aria-invalid={!!errors.currency}
                {...form.register('currency')}
              />
            </Field>
          </div>
          <fieldset className="border-border grid gap-4 rounded-lg border p-4">
            <legend className="text-muted-foreground px-1 text-[12.5px] font-medium">
              Matching rules
            </legend>
            <div className="grid grid-cols-2 gap-4">
              <Field
                label="Amount tolerance"
                htmlFor="e-tol"
                error={errors.amountTolerance?.message}
                hint="e.g. 2.00 for bank fees"
              >
                <Input
                  id="e-tol"
                  type="number"
                  step="0.01"
                  min="0"
                  className="money"
                  {...form.register('amountTolerance')}
                />
              </Field>
              <Field
                label="…or percentage (%)"
                htmlFor="e-pct"
                error={errors.amountTolerancePct?.message}
                hint="The larger applies"
              >
                <Input
                  id="e-pct"
                  type="number"
                  step="0.1"
                  min="0"
                  className="money"
                  {...form.register('amountTolerancePct')}
                />
              </Field>
              <Field
                label="Days before invoice date"
                htmlFor="e-before"
                error={errors.daysBeforeInvoice?.message}
              >
                <Input
                  id="e-before"
                  type="number"
                  min="0"
                  {...form.register('daysBeforeInvoice')}
                />
              </Field>
              <Field
                label="Days after due date"
                htmlFor="e-after"
                error={errors.daysAfterDue?.message}
              >
                <Input id="e-after" type="number" min="0" {...form.register('daysAfterDue')} />
              </Field>
            </div>
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isPending}>
              {isEdit ? 'Save settings' : 'Add client'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function ArchiveToggle({
  slug,
  entityId,
  name,
  isArchived,
}: {
  slug: string
  entityId: string
  name: string
  isArchived: boolean
}) {
  const [isPending, startTransition] = useTransition()
  const run = () =>
    startTransition(async () => {
      const r = await setEntityArchived(slug, entityId, !isArchived)
      if (r.ok) toast.success(isArchived ? `${name} restored` : `${name} archived`)
      else toast.error(r.error)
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
      description="Archived clients are hidden from navigation and don’t count toward your plan’s client limit. Their data is kept and you can restore them at any time."
      confirmLabel="Archive"
      isDestructive={false}
      isPending={isPending}
      onConfirm={run}
    />
  )
}
