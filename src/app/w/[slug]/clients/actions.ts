'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { logActivity } from '@/lib/activity'
import { fail, ok } from '@/lib/actions/result'
import { runWorkspaceAction } from '@/lib/actions/run'
import { assertCan } from '@/lib/auth/dal'
import { createClient } from '@/lib/supabase/server'
import { entitySchema, type EntityValues } from '@/lib/validation'

const uuid = z.string().uuid()

function toColumns(values: EntityValues) {
  return {
    name: values.name,
    currency: values.currency,
    amount_tolerance_minor: Math.round(values.amountTolerance * 100),
    amount_tolerance_pct: values.amountTolerancePct / 100,
    days_before_invoice: values.daysBeforeInvoice,
    days_after_due: values.daysAfterDue,
  }
}

export async function createEntity(slug: string, input: unknown) {
  return runWorkspaceAction(slug, 'entities.create', async (ctx) => {
    assertCan(ctx, 'entities.manage')
    const values = entitySchema.parse(input)
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('entities')
      .insert({ ...toColumns(values), workspace_id: ctx.workspace.id })
      .select('id')
      .single()
    if (error) throw error
    await logActivity({
      workspaceId: ctx.workspace.id,
      actorId: ctx.user.id,
      action: 'entity.created',
      entityId: data.id,
      metadata: { name: values.name },
    })
    revalidatePath(`/w/${slug}`, 'layout')
    return ok({ id: data.id })
  })
}

export async function updateEntity(slug: string, entityId: string, input: unknown) {
  return runWorkspaceAction(slug, 'entities.update', async (ctx) => {
    assertCan(ctx, 'entities.manage')
    const values = entitySchema.parse(input)
    const supabase = await createClient()
    const { data: existing } = await supabase
      .from('entities')
      .select('currency')
      .eq('id', uuid.parse(entityId))
      .eq('workspace_id', ctx.workspace.id)
      .maybeSingle()
    if (!existing) return fail('not_found', 'Client not found.')
    if (existing.currency !== values.currency) {
      const { count } = await supabase
        .from('transactions')
        .select('id', { count: 'exact', head: true })
        .eq('entity_id', entityId)
      if (count)
        return fail('validation', 'Currency can’t change once bank lines are imported.', {
          currency: 'Locked after import',
        })
    }
    const { error } = await supabase
      .from('entities')
      .update(toColumns(values))
      .eq('id', entityId)
      .eq('workspace_id', ctx.workspace.id)
    if (error) throw error
    revalidatePath(`/w/${slug}`, 'layout')
    return ok({ id: entityId })
  })
}

export async function setEntityArchived(slug: string, entityId: string, isArchived: boolean) {
  return runWorkspaceAction(slug, 'entities.archive', async (ctx) => {
    assertCan(ctx, 'entities.manage')
    const supabase = await createClient()
    const { error } = await supabase
      .from('entities')
      .update({ is_archived: isArchived })
      .eq('id', uuid.parse(entityId))
      .eq('workspace_id', ctx.workspace.id)
    if (error) throw error
    revalidatePath(`/w/${slug}`, 'layout')
    return ok()
  })
}
