import 'server-only'
import type { Json } from '@/lib/supabase/database.types'
import { createClient } from '@/lib/supabase/server'

interface ActivityInput {
  workspaceId: string
  actorId: string
  action: string
  /** The client brand the action relates to, if any. */
  brandId?: string
  metadata?: Record<string, Json>
}

/**
 * Appends to the workspace audit trail. Failures are logged, not thrown: the user's action already
 * succeeded and shouldn't be reported as failed because the audit write didn't.
 */
export async function logActivity(input: ActivityInput): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase.from('activity_log').insert({
    workspace_id: input.workspaceId,
    actor_id: input.actorId,
    action: input.action,
    brand_id: input.brandId ?? null,
    metadata: input.metadata ?? {},
  })
  if (error) console.error(`[activity] failed to record ${input.action}: ${error.code}`)
}
