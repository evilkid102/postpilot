'use client'

import { FileUp, Upload } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { BrandDot } from '@/components/posts/post-bits'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Field } from '@/components/ui/input'
import { Select } from '@/components/ui/menu'
import { parseMetricsCsv, type ParsedMetrics } from '@/lib/analytics/import'
import { CHANNEL_ORDER, CHANNELS } from '@/lib/posts/channels'
import type { PostChannel } from '@/lib/supabase/types'
import { importMetrics } from './actions'

const MAX_FILE_BYTES = 5 * 1024 * 1024

export function ImportDialog({
  slug,
  brands,
}: {
  slug: string
  brands: Array<{ id: string; name: string; color: string }>
}) {
  const router = useRouter()
  const [brandId, setBrandId] = useState(brands[0]?.id ?? '')
  const [fallback, setFallback] = useState<PostChannel | 'none'>('none')
  const [dayFirst, setDayFirst] = useState(true)
  const [file, setFile] = useState<{ name: string; text: string } | null>(null)
  const [isOpen, setIsOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const parsed: ParsedMetrics | null = file
    ? parseMetricsCsv(file.text, {
        fallbackChannel: fallback === 'none' ? undefined : fallback,
        dayFirst,
      })
    : null

  async function choose(f: File | undefined) {
    if (!f) return
    if (f.size > MAX_FILE_BYTES) return void toast.error('CSV files must be 5 MB or smaller.')
    setFile({ name: f.name, text: await f.text() })
  }

  function submit() {
    if (!parsed?.rows.length) return
    startTransition(async () => {
      const r = await importMetrics(slug, { brandId, fileName: file?.name, rows: parsed.rows })
      if (!r.ok) return void toast.error(r.error)
      toast.success(`${r.data.rows} rows imported`)
      setIsOpen(false)
      setFile(null)
      router.refresh()
    })
  }

  if (brands.length === 0) return null
  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <Upload /> Import CSV
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader
          title="Import analytics"
          description="Upload a CSV exported from a network or a spreadsheet. Columns: date, channel, impressions, and optionally engagements, clicks and post URL. Re-importing the same rows replaces them."
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Client" htmlFor="imp-brand">
            <Select
              id="imp-brand"
              value={brandId}
              onValueChange={setBrandId}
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
          <Field label="If the file has no channel column" htmlFor="imp-channel">
            <Select
              id="imp-channel"
              value={fallback}
              onValueChange={(v) => setFallback(v as PostChannel | 'none')}
              options={[
                { value: 'none', label: 'File has a channel column' },
                ...CHANNEL_ORDER.map((c) => ({
                  value: c,
                  label: `All rows are ${CHANNELS[c].label}`,
                })),
              ]}
            />
          </Field>
        </div>
        <label className="border-border hover:border-signal-400 flex cursor-pointer flex-col items-center gap-1 rounded-lg border border-dashed p-6 text-center text-[13px] transition-colors">
          <FileUp className="text-muted-foreground size-5" />
          <span className="font-medium">{file ? file.name : 'Choose a CSV file'}</span>
          <span className="text-muted-foreground text-[12px]">Up to 5 MB and 5,000 rows</span>
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            aria-label="CSV file"
            onChange={(e) => choose(e.target.files?.[0])}
          />
        </label>
        <label className="flex items-center gap-2 text-[13px]">
          <input
            type="checkbox"
            checked={dayFirst}
            onChange={(e) => setDayFirst(e.target.checked)}
          />
          Dates like 03/11/2026 are day/month/year
        </label>
        {parsed && (
          <div className="bg-surface-muted rounded-md p-3 text-[12.5px]" role="status">
            {parsed.missingColumns.length > 0 ? (
              <p className="text-red-600 dark:text-red-400">
                Missing columns: {parsed.missingColumns.join(', ')}.
              </p>
            ) : (
              <>
                <p>
                  <span className="font-medium">{parsed.rows.length}</span> rows ready
                  {parsed.errors.length > 0 && (
                    <span className="text-amber-700 dark:text-amber-300">
                      {' '}
                      · {parsed.errors.length} skipped
                    </span>
                  )}
                </p>
                {parsed.errors.slice(0, 5).map((e) => (
                  <p key={e.line} className="text-muted-foreground">
                    Line {e.line}: {e.message}
                  </p>
                ))}
              </>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="secondary" onClick={() => setIsOpen(false)}>
            Cancel
          </Button>
          <Button disabled={!parsed?.rows.length} isLoading={isPending} onClick={submit}>
            Import {parsed?.rows.length ? `${parsed.rows.length} rows` : ''}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
