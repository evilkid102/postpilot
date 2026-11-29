import type { ReactNode } from 'react'
import { AppShell } from '@/components/app/app-shell'
import { getWorkspaceContext } from '@/lib/auth/dal'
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

  const [{ data: entities }, { data: suggestions }, { data: exceptions }, { data: activity }] =
    await Promise.all([
      supabase
        .from('entities')
        .select('id, name, currency')
        .eq('workspace_id', ctx.workspace.id)
        .eq('is_archived', false)
        .order('name'),
      supabase
        .from('match_suggestions')
        .select('entity_id')
        .eq('workspace_id', ctx.workspace.id)
        .eq('status', 'pending'),
      supabase
        .from('recon_exceptions')
        .select('entity_id')
        .eq('workspace_id', ctx.workspace.id)
        .eq('status', 'open'),
      supabase
        .from('activity_log')
        .select('id, action, metadata, created_at')
        .eq('workspace_id', ctx.workspace.id)
        .neq('actor_id', ctx.user.id)
        .order('created_at', { ascending: false })
        .limit(12),
    ])

  const count = (rows: Array<{ entity_id: string }> | null, id: string) =>
    (rows ?? []).filter((r) => r.entity_id === id).length

  return (
    <AppShell
      workspace={{
        name: ctx.workspace.name,
        slug,
        plan: ctx.workspace.plan,
        isDemo: ctx.workspace.is_demo,
      }}
      user={{ id: ctx.user.id, name: ctx.user.fullName || ctx.user.email, email: ctx.user.email }}
      entities={(entities ?? []).map((e) => ({
        ...e,
        suggestions: count(suggestions, e.id),
        exceptions: count(exceptions, e.id),
      }))}
      aiMode={features.ai ? 'live' : 'demo'}
      notifications={(activity ?? []).map((a) => ({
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
