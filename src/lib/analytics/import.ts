import Papa from 'papaparse'
import { CHANNEL_ORDER, isChannel } from '@/lib/posts/channels'
import type { PostChannel } from '@/lib/supabase/types'

export const MAX_METRIC_ROWS = 5000

export interface MetricRow {
  date: string
  channel: PostChannel
  url: string | null
  impressions: number
  engagements: number
  clicks: number
}

export interface ParsedMetrics {
  rows: MetricRow[]
  errors: { line: number; message: string }[]
  missingColumns: string[]
}

/** Header aliases seen in network exports and spreadsheets (matched case-insensitively). */
const ALIASES = {
  date: ['date', 'day', 'published', 'publish date', 'post date', 'posted'],
  channel: ['channel', 'network', 'platform', 'source'],
  url: ['url', 'post url', 'permalink', 'link', 'post link'],
  impressions: ['impressions', 'views', 'reach', 'video views'],
  engagements: ['engagements', 'engagement', 'interactions', 'total engagements'],
  clicks: ['clicks', 'link clicks', 'url clicks'],
} as const

type Field = keyof typeof ALIASES

const CHANNEL_ALIASES: Record<string, PostChannel> = {
  ig: 'instagram',
  insta: 'instagram',
  fb: 'facebook',
  meta: 'facebook',
  li: 'linkedin',
  'linked in': 'linkedin',
  twitter: 'x',
  'x (twitter)': 'x',
  tt: 'tiktok',
}

function normaliseHeader(h: string): string {
  return h.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ')
}

export function mapHeaders(headers: string[]): Partial<Record<Field, string>> {
  const map: Partial<Record<Field, string>> = {}
  for (const field of Object.keys(ALIASES) as Field[]) {
    const aliases = ALIASES[field] as readonly string[]
    const match = headers.find((h) => aliases.includes(normaliseHeader(h)))
    if (match) map[field] = match
  }
  return map
}

export function parseChannel(value: string): PostChannel | null {
  const v = value.trim().toLowerCase()
  if (isChannel(v)) return v
  return CHANNEL_ALIASES[v] ?? null
}

/** Accepts YYYY-MM-DD, ISO timestamps, and D/M/YYYY or M/D/YYYY (dayFirst decides). */
export function parseDate(value: string, dayFirst = true): string | null {
  const v = value.trim()
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(v)
  const slash = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/.exec(v)
  let y: number, m: number, d: number
  if (iso) [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])]
  else if (slash) {
    const [a, b] = [Number(slash[1]), Number(slash[2])]
    ;[d, m] = dayFirst ? [a, b] : [b, a]
    y = Number(slash[3])
  } else return null
  const date = new Date(Date.UTC(y, m - 1, d))
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d)
    return null
  return date.toISOString().slice(0, 10)
}

function parseCount(value: string | undefined): number | null {
  if (value === undefined || value.trim() === '') return 0
  const n = Number(value.replace(/[,\s]/g, ''))
  return Number.isInteger(n) && n >= 0 && n <= 2_000_000_000 ? n : null
}

function parseUrl(value: string | undefined): string | null {
  const v = value?.trim()
  if (!v) return null
  return /^https?:\/\/\S+$/i.test(v) && v.length <= 500 ? v : null
}

export function parseMetricsCsv(
  text: string,
  opts: { fallbackChannel?: PostChannel; dayFirst?: boolean } = {},
): ParsedMetrics {
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ''), {
    header: true,
    skipEmptyLines: 'greedy',
  })
  const headers = parsed.meta.fields ?? []
  const map = mapHeaders(headers)
  const required: Field[] = ['date', 'impressions']
  if (!opts.fallbackChannel) required.push('channel')
  const missingColumns = required.filter((f) => !map[f])
  if (missingColumns.length > 0) return { rows: [], errors: [], missingColumns }

  const rows: MetricRow[] = []
  const errors: ParsedMetrics['errors'] = []
  parsed.data.slice(0, MAX_METRIC_ROWS).forEach((record, index) => {
    const line = index + 2 // header is line 1
    const date = parseDate(record[map.date!] ?? '', opts.dayFirst ?? true)
    const channel = map.channel
      ? parseChannel(record[map.channel] ?? '')
      : (opts.fallbackChannel ?? null)
    const impressions = parseCount(record[map.impressions!])
    const engagements = parseCount(map.engagements ? record[map.engagements] : undefined)
    const clicks = parseCount(map.clicks ? record[map.clicks] : undefined)
    if (!date) return errors.push({ line, message: 'Unreadable date.' })
    if (!channel)
      return errors.push({
        line,
        message: `Unknown channel. Use one of: ${CHANNEL_ORDER.join(', ')}.`,
      })
    if (impressions === null || engagements === null || clicks === null)
      return errors.push({ line, message: 'Counts must be whole, non-negative numbers.' })
    rows.push({
      date,
      channel,
      url: parseUrl(map.url ? record[map.url] : undefined),
      impressions,
      engagements,
      clicks,
    })
  })
  if (parsed.data.length > MAX_METRIC_ROWS)
    errors.push({
      line: MAX_METRIC_ROWS + 2,
      message: `Only the first ${MAX_METRIC_ROWS} rows are imported.`,
    })
  return { rows, errors, missingColumns: [] }
}

export function engagementRate(engagements: number, impressions: number): number | null {
  return impressions > 0 ? engagements / impressions : null
}
