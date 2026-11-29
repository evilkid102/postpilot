import 'server-only'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { getWorkspaceContext, type WorkspaceContext } from '@/lib/auth/dal'
import { createClient } from '@/lib/supabase/server'
import type { Entity } from '@/lib/supabase/types'

export interface EntityContext extends WorkspaceContext {
  entity: Entity
}

/** Resolves workspace + client from the URL. RLS hides other firms' clients → 404. */
export const getEntityContext = cache(
  async (slug: string, entityId: string): Promise<EntityContext> => {
    const ctx = await getWorkspaceContext(slug)
    if (!/^[0-9a-f-]{36}$/.test(entityId)) notFound()
    const supabase = await createClient()
    const { data: entity } = await supabase
      .from('entities')
      .select('*')
      .eq('id', entityId)
      .eq('workspace_id', ctx.workspace.id)
      .maybeSingle()
    if (!entity) notFound()
    return { ...ctx, entity }
  },
)
