'use client'

import { Sparkles, Wand2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useMemo, useState, useTransition } from 'react'
import { toast } from 'sonner'
import { FormError } from '@/app/(auth)/form-parts'
import { BrandDot, ChannelPicker } from '@/components/posts/post-bits'
import { PostPreview } from '@/components/posts/post-preview'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, Input, Textarea } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  Select,
} from '@/components/ui/menu'
import { Segmented } from '@/components/ui/misc'
import { checkCaption, CHANNELS, visibleLength } from '@/lib/posts/channels'
import type { PostChannel } from '@/lib/supabase/types'
import { useIsClient } from '@/lib/hooks/use-is-client'
import { cn } from '@/lib/utils'
import { rewriteCaption, savePost } from './actions'
import { MediaField, type MediaItem } from './media-field'
import { PostActionBar, type Workflow } from './post-actions'

export interface EditorBrand {
  id: string
  name: string
  color: string
  defaultChannels: PostChannel[]
}

export interface EditorPost {
  id: string
  brandId: string
  title: string
  caption: string
  channels: PostChannel[]
  scheduledAt: string | null
  media: MediaItem[]
}

const REWRITES = [
  ['shorter', 'Make it shorter'],
  ['friendlier', 'Make it friendlier'],
  ['professional', 'Make it more professional'],
  ['cta', 'Add a call to action'],
] as const

/** ISO → value for <input type="datetime-local"> in the viewer's zone. */
function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function PostEditor({
  slug,
  brands,
  post,
  isLocked,
  aiMode,
  initialDate,
  workflow,
}: {
  slug: string
  brands: EditorBrand[]
  post: EditorPost | null
  isLocked: boolean
  aiMode: 'live' | 'demo'
  initialDate?: string
  workflow?: Workflow
}) {
  const router = useRouter()
  const isClient = useIsClient()
  const firstBrand = brands.find((b) => b.id === post?.brandId) ?? brands[0]
  const [brandId, setBrandId] = useState(firstBrand?.id ?? '')
  const brand = brands.find((b) => b.id === brandId) ?? firstBrand
  const [title, setTitle] = useState(post?.title ?? '')
  const [caption, setCaption] = useState(post?.caption ?? '')
  const [channels, setChannels] = useState<PostChannel[]>(
    post?.channels ?? brand?.defaultChannels ?? ['instagram'],
  )
  const [media, setMedia] = useState<MediaItem[]>(post?.media ?? [])
  const [schedule, setSchedule] = useState(
    toLocalInput(post?.scheduledAt ?? (initialDate ? `${initialDate}T10:00` : null)),
  )
  const [previewChannel, setPreviewChannel] = useState<PostChannel | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSaving, startSave] = useTransition()
  const [isRewriting, startRewrite] = useTransition()

  const issues = useMemo(() => checkCaption(caption, channels), [caption, channels])
  const length = visibleLength(caption)
  const scheduledIso = schedule ? new Date(schedule).toISOString() : null
  const isDirty =
    Boolean(post) &&
    (title !== post!.title ||
      caption !== post!.caption ||
      channels.join() !== post!.channels.join() ||
      media.map((m) => m.path).join() !== post!.media.map((m) => m.path).join() ||
      scheduledIso !== (post!.scheduledAt ? new Date(post!.scheduledAt).toISOString() : null))
  const shownPreview =
    previewChannel && channels.includes(previewChannel) ? previewChannel : channels[0]

  function changeBrand(id: string) {
    setBrandId(id)
    if (!post) setChannels(brands.find((b) => b.id === id)?.defaultChannels ?? channels)
    setMedia([]) // media lives under the brand's storage folder
  }

  function save(after?: (id: string) => void) {
    setFormError(null)
    setErrors({})
    startSave(async () => {
      const result = await savePost(slug, post?.id ?? null, {
        brandId,
        title,
        caption,
        channels,
        scheduledAt: scheduledIso,
        mediaPaths: media.map((m) => m.path),
      })
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {})
        setFormError(result.error)
        return
      }
      if (after) return after(result.data.id)
      toast.success(post ? 'Post saved' : 'Draft created')
      if (!post) router.push(`/w/${slug}/posts/${result.data.id}`)
      else router.refresh()
    })
  }

  function rewrite(style: (typeof REWRITES)[number][0]) {
    startRewrite(async () => {
      const result = await rewriteCaption(slug, { brandId, caption, style, channels })
      if (!result.ok) return void toast.error(result.error)
      setCaption(result.data.caption)
      toast.success(
        result.data.mode === 'demo' ? 'Rewritten by Demo AI (no API key set)' : 'Caption rewritten',
      )
    })
  }

  if (!brand)
    return (
      <Card className="p-8 text-center">
        <p className="text-muted-foreground text-sm">Add a client brand before creating posts.</p>
        <Button className="mt-4" onClick={() => router.push(`/w/${slug}/brands?new=1`)}>
          Add a brand
        </Button>
      </Card>
    )

  return (
    <div className="space-y-4">
      {post && workflow && (
        <PostActionBar
          slug={slug}
          postId={post.id}
          workflow={workflow}
          isDirty={isDirty}
          saveThen={(next) => (isDirty ? save(() => next()) : next())}
        />
      )}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Card className="space-y-5 p-5 md:p-6">
          <FormError message={formError} />
          <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
            <Field
              label="Working title"
              htmlFor="p-title"
              error={errors.title}
              hint="Only your team and the client see this."
            >
              <Input
                id="p-title"
                value={title}
                disabled={isLocked}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={140}
                aria-invalid={!!errors.title}
              />
            </Field>
            <Field label="Client" htmlFor="p-brand" error={errors.brandId}>
              <Select
                id="p-brand"
                value={brandId}
                onValueChange={changeBrand}
                disabled={isLocked || Boolean(post)}
                options={brands.map((b) => ({
                  value: b.id,
                  label: (
                    <span className="flex items-center gap-2">
                      <BrandDot color={b.color} /> {b.name}
                    </span>
                  ),
                }))}
              />
            </Field>
          </div>

          <Field label="Channels" htmlFor="p-ch-instagram" error={errors.channels}>
            <ChannelPicker
              value={channels}
              onChange={setChannels}
              disabled={isLocked}
              idPrefix="p-ch"
            />
          </Field>

          <div className="space-y-1.5">
            <div className="flex items-end justify-between gap-2">
              <label htmlFor="p-caption" className="text-[13px] font-medium">
                Caption
              </label>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={isLocked || !caption.trim() || isRewriting}
                    isLoading={isRewriting}
                  >
                    <Wand2 /> Rewrite
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>
                    {aiMode === 'demo' ? 'Demo AI (no API key)' : 'AI rewrite'}
                  </DropdownMenuLabel>
                  {REWRITES.map(([style, label]) => (
                    <DropdownMenuItem key={style} onSelect={() => rewrite(style)}>
                      <Sparkles /> {label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <Textarea
              id="p-caption"
              rows={8}
              value={caption}
              disabled={isLocked}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write the caption your client will review…"
              aria-invalid={issues.length > 0 || !!errors.caption}
              aria-describedby="p-caption-counts"
            />
            <div id="p-caption-counts" className="flex flex-wrap gap-x-3 gap-y-1 text-[12px]">
              {channels.map((c) => {
                const over = length > CHANNELS[c].maxLength
                return (
                  <span
                    key={c}
                    className={cn(
                      'tabular',
                      over ? 'font-medium text-red-600 dark:text-red-400' : 'text-muted-foreground',
                    )}
                  >
                    {CHANNELS[c].label} {length.toLocaleString()}/
                    {CHANNELS[c].maxLength.toLocaleString()}
                  </span>
                )
              })}
            </div>
            {issues.length > 0 && (
              <ul className="space-y-0.5 text-[12.5px] text-red-600 dark:text-red-400" role="alert">
                {issues.map((i) => (
                  <li key={i.channel + i.message}>{i.message}</li>
                ))}
              </ul>
            )}
          </div>

          <Field label="Images" htmlFor="p-media" hint="PNG, JPEG, WebP or GIF, up to 8 MB each.">
            <MediaField
              slug={slug}
              brandId={brandId}
              items={media}
              onChange={setMedia}
              disabled={isLocked}
            />
          </Field>

          <Field
            label="Scheduled for"
            htmlFor="p-when"
            error={errors.scheduledAt}
            hint="Your local time. Leave empty to keep it unscheduled."
          >
            <Input
              id="p-when"
              type="datetime-local"
              value={isClient ? schedule : ''}
              disabled={isLocked}
              onChange={(e) => setSchedule(e.target.value)}
              className="max-w-60"
            />
          </Field>

          {!isLocked && (
            <div className="border-border flex justify-end gap-2 border-t pt-4">
              <Button onClick={() => save()} isLoading={isSaving}>
                {post ? 'Save changes' : 'Create draft'}
              </Button>
            </div>
          )}
        </Card>

        <div className="space-y-3 lg:sticky lg:top-4 lg:self-start">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[13px] font-medium">Preview</h2>
            {channels.length > 1 && shownPreview && (
              <Segmented
                value={shownPreview}
                onChange={(v) => setPreviewChannel(v as PostChannel)}
                options={channels.map((c) => ({ value: c, label: CHANNELS[c].short }))}
                aria-label="Preview channel"
              />
            )}
          </div>
          {shownPreview ? (
            <PostPreview
              channel={shownPreview}
              brandName={brand.name}
              brandColor={brand.color}
              caption={caption || 'Your caption will appear here.'}
              mediaUrls={media.map((m) => m.url)}
              scheduledAt={scheduledIso}
            />
          ) : (
            <Card className="text-muted-foreground p-6 text-center text-sm">
              Pick a channel to preview.
            </Card>
          )}
          <p className="text-muted-foreground text-[12px]">
            Previews approximate each network’s layout. Final rendering is up to the network.
          </p>
        </div>
      </div>
    </div>
  )
}
