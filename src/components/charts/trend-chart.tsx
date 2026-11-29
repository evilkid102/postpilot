'use client'

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

interface Point {
  month: string
  matched: number
  unmatched: number
}

const monthFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  year: '2-digit',
  timeZone: 'UTC',
})
const fmt = (iso: string) => monthFormat.format(new Date(`${iso}T00:00:00Z`))

const SERIES = [
  { key: 'matched', label: 'Reconciled', color: 'var(--series-matched)' },
  { key: 'unmatched', label: 'Unmatched', color: 'var(--series-unmatched)' },
] as const

/** Bank lines per month: reconciled vs still unmatched (stacked; legend + tooltip + table). */
export function TrendChart({ data }: { data: Point[] }) {
  return (
    <figure>
      <ul className="mb-3 flex gap-4 text-[12.5px]" aria-label="Legend">
        {SERIES.map((s) => (
          <li key={s.key} className="text-muted-foreground flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: s.color }} aria-hidden />{' '}
            {s.label}
          </li>
        ))}
      </ul>
      <div className="h-56" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 4, right: 4, bottom: 0, left: -20 }}
            barCategoryGap="28%"
          >
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis
              dataKey="month"
              tickFormatter={fmt}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11.5, fill: 'var(--muted-foreground)' }}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              width={44}
              tick={{ fontSize: 11.5, fill: 'var(--muted-foreground)' }}
            />
            <Tooltip cursor={{ fill: 'var(--surface-muted)' }} content={<TrendTooltip />} />
            {/* 2px surface-coloured stroke separates stacked segments */}
            <Bar
              dataKey="matched"
              stackId="a"
              fill="var(--series-matched)"
              stroke="var(--surface)"
              strokeWidth={2}
              animationDuration={700}
            />
            <Bar
              dataKey="unmatched"
              stackId="a"
              fill="var(--series-unmatched)"
              stroke="var(--surface)"
              strokeWidth={2}
              radius={[4, 4, 0, 0]}
              animationDuration={700}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>Bank lines reconciled and unmatched by month</caption>
        <thead>
          <tr>
            <th>Month</th>
            <th>Reconciled</th>
            <th>Unmatched</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.month}>
              <td>{fmt(d.month)}</td>
              <td>{d.matched}</td>
              <td>{d.unmatched}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

function TrendTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: Array<{ dataKey?: unknown; value?: unknown }>
  label?: unknown
}) {
  if (!active || !payload?.length || typeof label !== 'string') return null
  return (
    <div className="border-border bg-surface shadow-pop rounded-lg border px-3 py-2 text-[12.5px]">
      <p className="mb-1 font-medium">{fmt(label)}</p>
      {SERIES.map((s) => (
        <p key={s.key} className="text-muted-foreground flex items-center gap-2">
          <span className="size-2 rounded-sm" style={{ background: s.color }} aria-hidden />{' '}
          {s.label}
          <span className="tabular text-foreground ml-auto pl-4 font-medium">
            {String(payload.find((p) => p.dataKey === s.key)?.value ?? 0)}
          </span>
        </p>
      ))}
    </div>
  )
}
