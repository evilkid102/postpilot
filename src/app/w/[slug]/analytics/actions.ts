'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { fail, ok } from '@/lib/actions/result'
import { runWorkspaceAction } from '@/lib/actions/run'
import { MAX_METRIC_ROWS } from '@/lib/analytics/import'
import { CHANNEL_ORDER } from '@/lib/posts/channels'
import { createClient } from '@/lib/supabase/server'
import type { PostChannel } from '@/lib/supabase/types'

const rowSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  channel: z.enum(CHANNEL_ORDER as [PostChannel, ...PostChannel[]]),
  url: z.string().url().max(500).nullable(),
  impressions: z.number().int().min(0).max(2_000_000_000),
  engagements: z.number().int().min(0).max(2_000_000_000),
  clicks: z.number().int().min(0).max(2_000_000_000),
})

/** Rows are parsed in the browser for preview, then re-validated here before the atomic import. */
export async function importMetrics(slug: string, input: unknown) {
  return runWorkspaceAction(slug, 'metrics.import', async () => {
    const values = z
      .object({
        brandId: z.string().uuid(),
        fileName: z.string().trim().max(200).default('import.csv'),
        rows: z.array(rowSchema).min(1, 'No rows to import').max(MAX_METRIC_ROWS),
      })
      .parse(input)
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('import_metrics', {
      p_brand: values.brandId,
      p_file_name: values.fileName,
      p_rows: values.rows,
    })
    if (error) throw error
    if (!data) return fail('unknown', 'Nothing was imported.')
    revalidatePath(`/w/${slug}/analytics`)
    return ok({ rows: data })
  })
}
