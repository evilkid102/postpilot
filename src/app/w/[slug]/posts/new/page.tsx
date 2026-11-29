import type { Metadata } from 'next'
import { PageHeader } from '@/components/app/page-header'
import { getWorkspaceContext } from '@/lib/auth/dal'
import { getBrands, isUuid } from '@/lib/data/posts'
import { features } from '@/lib/env'
import { PostEditor } from '../post-editor'

export const metadata: Metadata = { title: 'New post' }

export default async function NewPostPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ brand?: string; date?: string }>
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams])
  const ctx = await getWorkspaceContext(slug)
  const brands = await getBrands(ctx.workspace.id)
  const preferred = isUuid(sp.brand) ? brands.find((b) => b.id === sp.brand) : undefined
  const ordered = preferred ? [preferred, ...brands.filter((b) => b.id !== preferred.id)] : brands
  const date = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? '') ? sp.date : undefined

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">
      <PageHeader
        title="New post"
        description="Drafts stay internal until you submit them for approval."
      />
      <PostEditor
        slug={slug}
        brands={ordered.map((b) => ({
          id: b.id,
          name: b.name,
          color: b.color,
          defaultChannels: b.default_channels,
        }))}
        post={null}
        isLocked={false}
        aiMode={features.ai ? 'live' : 'demo'}
        initialDate={date}
      />
    </div>
  )
}
