'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { logActivity } from '@/lib/activity'
import { fail, ok } from '@/lib/actions/result'
import { runWorkspaceAction } from '@/lib/actions/run'
import { assertCan } from '@/lib/auth/dal'
import { publicEnv } from '@/lib/env'
import { createClient } from '@/lib/supabase/server'
import { brandSchema, reviewLinkSchema, type BrandValues } from '@/lib/validation'

const uuid = z.string().uuid()

function toColumns(values: z.output<typeof brandSchema>) {
  return {
    name: values.name,
    color: values.color.toUpperCase(),
    voice: values.voice,
    default_channels: values.defaultChannels,
    require_internal_approval: values.requireInternalApproval,
  }
}

export async function createBrand(slug: string, input: BrandValues) {
  return runWorkspaceAction(slug, 'brands.create', async (ctx) => {
    assertCan(ctx, 'brands.manage')
    const values = brandSchema.parse(input)
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('brands')
      .insert({ ...toColumns(values), workspace_id: ctx.workspace.id })
      .select('id')
      .single()
    if (error) throw error
    await logActivity({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: 'brand.created',
      brandId: data.id,
      metadata: { name: values.name },
    })
    revalidatePath(`/w/${slug}`, 'layout')
    return ok({ id: data.id })
  })
}

export async function updateBrand(slug: string, brandId: string, input: BrandValues) {
  return runWorkspaceAction(slug, 'brands.update', async (ctx) => {
    assertCan(ctx, 'brands.manage')
    const values = brandSchema.parse(input)
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('brands')
      .update(toColumns(values))
      .eq('id', uuid.parse(brandId))
      .eq('workspace_id', ctx.workspace.id)
      .select('id')
      .maybeSingle()
    if (error) throw error
    if (!data) return fail('not_found', 'Client not found.')
    revalidatePath(`/w/${slug}`, 'layout')
    return ok({ id: data.id })
  })
}

export async function setBrandArchived(slug: string, brandId: string, isArchived: boolean) {
  return runWorkspaceAction(slug, 'brands.archive', async (ctx) => {
    assertCan(ctx, 'brands.manage')
    const supabase = await createClient()
    const { error } = await supabase
      .from('brands')
      .update({ is_archived: isArchived })
      .eq('id', uuid.parse(brandId))
      .eq('workspace_id', ctx.workspace.id)
    if (error) throw error
    revalidatePath(`/w/${slug}`, 'layout')
    return ok()
  })
}

/** Creates a review link and returns its URL. The token is shown once and stored only as a hash. */
export async function createReviewLink(slug: string, brandId: string, input: unknown) {
  return runWorkspaceAction(slug, 'review_links.create', async () => {
    const values = reviewLinkSchema.parse(input)
    const supabase = await createClient()
    const { data: token, error } = await supabase.rpc('create_review_link', {
      p_brand: uuid.parse(brandId),
      p_label: values.label,
      p_days: values.days,
    })
    if (error) throw error
    revalidatePath(`/w/${slug}/brands`)
    return ok({ url: `${publicEnv.appUrl}/review/${token}` })
  })
}

export async function revokeReviewLink(slug: string, linkId: string) {
  return runWorkspaceAction(slug, 'review_links.revoke', async (ctx) => {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('review_links')
      .update({ revoked_at: new Date().toISOString() })
      .eq('id', uuid.parse(linkId))
      .eq('workspace_id', ctx.workspace.id)
      .is('revoked_at', null)
      .select('id')
      .maybeSingle()
    if (error) throw error
    if (!data) return fail('not_found', 'That link was already revoked.')
    revalidatePath(`/w/${slug}/brands`)
    return ok()
  })
}
