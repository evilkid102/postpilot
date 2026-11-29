'use client'

import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { FormError } from '@/app/(auth)/form-parts'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/input'
import { useActionForm } from '@/lib/hooks/use-action-form'
import { portalBrandingSchema } from '@/lib/validation'
import { updatePortalBranding } from './actions'

export function PortalBrandingForm({
  slug,
  initial,
  isDisabled,
}: {
  slug: string
  initial: { portalName: string; portalAccent: string }
  isDisabled: boolean
}) {
  const router = useRouter()
  const { form, onSubmit, formError, isPending } = useActionForm({
    schema: portalBrandingSchema,
    defaultValues: initial,
    action: (values) => updatePortalBranding(slug, values),
    onSuccess: () => {
      toast.success('Portal branding saved')
      form.reset(form.getValues())
      router.refresh()
    },
  })
  const { errors, isDirty } = form.formState
  const accent = form.watch('portalAccent')

  return (
    <form onSubmit={onSubmit} noValidate className="grid max-w-xl gap-4">
      <FormError message={formError} />
      <fieldset disabled={isDisabled} className="grid gap-4 sm:grid-cols-[1fr_180px]">
        <Field
          label="Name clients see"
          htmlFor="portal-name"
          error={errors.portalName?.message}
          hint="Defaults to your workspace name."
        >
          <Input
            id="portal-name"
            placeholder="Brightside Social"
            {...form.register('portalName')}
          />
        </Field>
        <Field
          label="Accent colour"
          htmlFor="portal-accent"
          error={errors.portalAccent?.message}
          hint="Buttons and highlights."
        >
          <div className="flex items-center gap-2">
            <span
              className="border-border size-9 shrink-0 rounded-md border"
              style={{
                backgroundColor: /^#[0-9a-f]{6}$/i.test(accent ?? '') ? accent : 'transparent',
              }}
              aria-hidden
            />
            <Input
              id="portal-accent"
              placeholder="#3156F5"
              className="money uppercase"
              {...form.register('portalAccent')}
            />
          </div>
        </Field>
      </fieldset>
      {!isDisabled && (
        <div>
          <Button type="submit" isLoading={isPending} disabled={!isDirty}>
            Save branding
          </Button>
        </div>
      )}
    </form>
  )
}
