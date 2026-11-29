'use client'

import { ImagePlus, Loader2, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { MAX_MEDIA_PER_POST } from '@/lib/uploads'
import { uploadMedia } from './actions'

export interface MediaItem {
  path: string
  url: string
}

export function MediaField({
  slug,
  brandId,
  items,
  onChange,
  disabled,
}: {
  slug: string
  brandId: string
  items: MediaItem[]
  onChange: (next: MediaItem[]) => void
  disabled?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(0)

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return
    const room = MAX_MEDIA_PER_POST - items.length
    const chosen = Array.from(files).slice(0, room)
    if (files.length > room) toast.message(`Only ${MAX_MEDIA_PER_POST} images per post.`)
    setUploading((n) => n + chosen.length)
    const added: MediaItem[] = []
    for (const file of chosen) {
      const form = new FormData()
      form.set('brandId', brandId)
      form.set('file', file)
      const result = await uploadMedia(slug, form)
      if (result.ok) added.push(result.data)
      else toast.error(`${file.name}: ${result.error}`)
      setUploading((n) => n - 1)
    }
    if (added.length) onChange([...items, ...added])
    if (input.current) input.current.value = ''
  }

  return (
    <div className="flex flex-wrap gap-2">
      <AnimatePresence initial={false}>
        {items.map((m, i) => (
          <motion.div
            key={m.path}
            layout
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="group border-border relative size-20 overflow-hidden rounded-lg border"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- signed storage URL */}
            <img src={m.url} alt={`Image ${i + 1}`} className="size-full object-cover" />
            {!disabled && (
              <button
                type="button"
                onClick={() => onChange(items.filter((x) => x.path !== m.path))}
                className="absolute top-1 right-1 rounded-full bg-black/60 p-0.5 text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                aria-label={`Remove image ${i + 1}`}
              >
                <X className="size-3.5" />
              </button>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
      {!disabled && items.length < MAX_MEDIA_PER_POST && (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={uploading > 0 || !brandId}
          className="border-border text-muted-foreground hover:border-signal-400 hover:text-signal-700 dark:hover:text-signal-300 flex size-20 flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-[11.5px] transition-colors disabled:opacity-60"
        >
          {uploading > 0 ? (
            <Loader2 className="size-5 animate-spin" />
          ) : (
            <ImagePlus className="size-5" />
          )}
          {uploading > 0 ? 'Uploading' : 'Add image'}
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        className="sr-only"
        aria-label="Upload images"
        onChange={(e) => handleFiles(e.target.files)}
      />
    </div>
  )
}
