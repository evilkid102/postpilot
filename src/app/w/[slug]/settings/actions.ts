'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { logActivity } from '@/lib/activity'
import { fail, ok } from '@/lib/actions/result'
import { runWorkspaceAction } from '@/lib/actions/run'
import { assertCan } from '@/lib/auth/dal'
import { createClient } from '@/lib/supabase/server'
import { portalBrandingSchema, workspaceSchema } from '@/lib/validation'

const settingsSchema = z.object({ name: workspaceSchema.shape.name })

export async function updateWorkspaceSettings(slug: string, input: unknown) {
  return runWorkspaceAction(slug, 'settings.update', async (ctx) => {
    assertCan(ctx, 'workspace.settings')
    const values = settingsSchema.parse(input)
    const supabase = await createClient()
    const { error } = await supabase
      .from('workspaces')
      .update({ name: values.name })
      .eq('id', ctx.workspace.id)
    if (error) throw error
    await logActivity({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: 'workspace.updated',
    })
    revalidatePath(`/w/${slug}`, 'layout')
    return ok()
  })
}

export async function deleteWorkspace(slug: string, confirmation: string) {
  const result = await runWorkspaceAction(slug, 'workspace.delete', async (ctx) => {
    assertCan(ctx, 'workspace.delete')
    if (confirmation !== ctx.workspace.slug)
      return fail('validation', 'Type the workspace URL exactly to confirm.')
    const supabase = await createClient()
    const { error, count } = await supabase
      .from('workspaces')
      .delete({ count: 'exact' })
      .eq('id', ctx.workspace.id)
    if (error) throw error
    if (!count) return fail('forbidden', 'Only the workspace owner can delete it.')
    return ok()
  })
  if (result.ok) redirect('/onboarding')
  return result
}

/** Client-portal branding (Pro+). The portal also ignores it on plans without the feature. */
export async function updatePortalBranding(slug: string, input: unknown) {
  return runWorkspaceAction(slug, 'settings.portal_branding', async (ctx) => {
    assertCan(ctx, 'workspace.settings')
    if (!ctx.limits.has_custom_branding)
      return fail('upgrade_required', 'Portal branding is available on the Pro and Business plans.')
    const values = portalBrandingSchema.parse(input)
    const supabase = await createClient()
    const { error } = await supabase
      .from('workspaces')
      .update({
        portal_name: values.portalName || null,
        portal_accent: values.portalAccent ? values.portalAccent.toUpperCase() : null,
      })
      .eq('id', ctx.workspace.id)
    if (error) throw error
    revalidatePath(`/w/${slug}/settings`)
    return ok()
  })
}
