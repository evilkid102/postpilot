import type { ReactNode } from 'react'
import { AppShell } from '@/components/app/app-shell'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { can } from '@/lib/auth/permissions'
import { features } from '@/lib/env'
import { createClient } from '@/lib/supabase/server'

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const ctx = await getWorkspaceContext(slug)
  const supabase = await createClient()
  const ws = ctx.workspace.id
  // Managers see internal sign-offs in their queue; everyone sees requested changes.
  const queueStatuses = can(ctx.role, 'posts.review_internal')
    ? (['internal_review', 'changes_requested'] as const)
    : (['changes_requested'] as const)

  const [{ data: brands }, { count: approvals }, { count: failures }, { data: activity }] =
    await Promise.all([
      supabase
        .from('brands')
        .select('id, name, color')
        .eq('workspace_id', ws)
        .eq('is_archived', false)
        .order('name'),
      supabase
        .from('posts')
        .select('id', { count: 'exact', head: true })
        .eq('workspace_id', ws)
        .in('status', [...queueStatuses]),
      supabase
        .from('posts')
        .select('id', { count: 'exact', head: true })
        .eq('workspace_id', ws)
        .eq('status', 'approved')
        .not('publish_error', 'is', null),
      supabase
        .from('activity_log')
        .select('id, action, metadata, created_at, actor_id')
        .eq('workspace_id', ws)
        .order('created_at', { ascending: false })
        .limit(20),
    ])

  return (
    <AppShell
      workspace={{
        name: ctx.workspace.name,
        slug,
        plan: ctx.workspace.plan,
        isDemo: ctx.workspace.is_demo,
      }}
      user={{ id: ctx.user.id, name: ctx.user.fullName || ctx.user.email, email: ctx.user.email }}
      brands={brands ?? []}
      counts={{ approvals: approvals ?? 0, publishFailures: failures ?? 0 }}
      aiMode={features.ai ? 'live' : 'demo'}
      notifications={(activity ?? [])
        // Your own actions aren't news; client decisions (no actor) always are.
        .filter((a) => a.actor_id !== ctx.user.id)
        .slice(0, 12)
        .map((a) => ({
          id: a.id,
          action: a.action,
          createdAt: a.created_at,
          metadata: (a.metadata ?? {}) as Record<string, unknown>,
        }))}
    >
      {children}
    </AppShell>
  )
}
