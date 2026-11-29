import { Palette } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { PageHeader } from '@/components/app/page-header'
import { ChannelChips } from '@/components/posts/post-bits'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/misc'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { can, isBlockedInDemo } from '@/lib/auth/permissions'
import { getBrands } from '@/lib/data/posts'
import { formatLimit } from '@/lib/plans'
import { createClient } from '@/lib/supabase/server'
import { ArchiveToggle, BrandDialog, ReviewLinks } from './brand-controls'

export const metadata: Metadata = { title: 'Brands' }

export default async function BrandsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ new?: string }>
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams])
  const ctx = await getWorkspaceContext(slug)
  const supabase = await createClient()
  const [brands, { data: links }, { data: counts }] = await Promise.all([
    getBrands(ctx.workspace.id, true),
    supabase
      .from('review_links')
      .select('id, brand_id, label, expires_at, revoked_at, last_used_at')
      .eq('workspace_id', ctx.workspace.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('posts')
      .select('brand_id, status')
      .eq('workspace_id', ctx.workspace.id)
      .in('status', ['client_review', 'changes_requested']),
  ])
  const canManage =
    can(ctx.role, 'brands.manage') && !(ctx.workspace.is_demo && isBlockedInDemo('brands.manage'))
  const active = brands.filter((b) => !b.is_archived).length
  const pending = (id: string) =>
    (counts ?? []).filter((c) => c.brand_id === id && c.status === 'client_review').length

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title="Client brands"
        description={`${active} of ${formatLimit(ctx.limits.brands)} active brands on the ${ctx.workspace.plan} plan.`}
        actions={
          canManage ? (
            <BrandDialog
              slug={slug}
              canUseInternalApproval={ctx.limits.has_internal_approval}
              openInitially={sp.new === '1'}
            />
          ) : undefined
        }
      />
      {ctx.workspace.is_demo && (
        <p className="border-border bg-surface-muted text-muted-foreground mb-4 rounded-md border px-3 py-2 text-[13px]">
          Brand settings are read-only in the shared demo. Review links still work.
        </p>
      )}
      {brands.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Palette />}
            title="No clients yet"
            description="Add the first brand you plan content for."
            action={
              canManage ? (
                <BrandDialog
                  slug={slug}
                  canUseInternalApproval={ctx.limits.has_internal_approval}
                />
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {brands.map((b) => (
            <Card
              key={b.id}
              className={b.is_archived ? 'opacity-60' : 'hover:shadow-pop transition-shadow'}
            >
              <div
                className="h-1.5 rounded-t-[inherit]"
                style={{ backgroundColor: b.color }}
                aria-hidden
              />
              <div className="space-y-3 p-5">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/w/${slug}/calendar?brand=${b.id}`}
                      className="font-display text-[16px] font-semibold hover:underline"
                    >
                      {b.name}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <ChannelChips channels={b.default_channels} />
                      {b.require_internal_approval && (
                        <Badge tone="violet">Internal sign-off</Badge>
                      )}
                      {b.is_archived && <Badge>Archived</Badge>}
                      {pending(b.id) > 0 && <Badge tone="blue">{pending(b.id)} with client</Badge>}
                    </div>
                  </div>
                  {canManage && (
                    <ArchiveToggle
                      slug={slug}
                      brandId={b.id}
                      name={b.name}
                      isArchived={b.is_archived}
                    />
                  )}
                </div>
                <p className="text-muted-foreground line-clamp-2 min-h-[2.5em] text-[13px]">
                  {b.voice || 'No brand voice yet.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {!b.is_archived && (
                    <ReviewLinks
                      slug={slug}
                      brandId={b.id}
                      brandName={b.name}
                      links={(links ?? [])
                        .filter((l) => l.brand_id === b.id)
                        .map((l) => ({
                          id: l.id,
                          label: l.label,
                          expiresAt: l.expires_at,
                          revokedAt: l.revoked_at,
                          lastUsedAt: l.last_used_at,
                        }))}
                    />
                  )}
                  {canManage && (
                    <BrandDialog
                      slug={slug}
                      canUseInternalApproval={ctx.limits.has_internal_approval}
                      brand={{
                        id: b.id,
                        values: {
                          name: b.name,
                          color: b.color,
                          voice: b.voice,
                          defaultChannels: b.default_channels,
                          requireInternalApproval: b.require_internal_approval,
                        },
                      }}
                    />
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
