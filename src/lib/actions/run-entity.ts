import 'server-only'
import { z } from 'zod'
import type { WorkspaceContext } from '@/lib/auth/dal'
import { createClient } from '@/lib/supabase/server'
import type { Entity } from '@/lib/supabase/types'
import { fail, type ActionResult } from './result'
import { runWorkspaceAction } from './run'

/** Like runWorkspaceAction, but also resolves the client (entity) and checks it belongs to the firm. */
export async function runEntityAction<T>(
  slug: string,
  entityId: string,
  name: string,
  fn: (ctx: WorkspaceContext, entity: Entity) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  return runWorkspaceAction(slug, name, async (ctx) => {
    if (!z.string().uuid().safeParse(entityId).success)
      return fail('not_found', 'Client not found.')
    const supabase = await createClient()
    const { data: entity } = await supabase
      .from('entities')
      .select('*')
      .eq('id', entityId)
      .eq('workspace_id', ctx.workspace.id)
      .maybeSingle()
    if (!entity) return fail('not_found', 'Client not found.')
    return fn(ctx, entity)
  })
}
