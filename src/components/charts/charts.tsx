'use client'

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'

const AXIS_TICK = { fontSize: 11.5, fill: 'var(--muted-foreground)' }
const dayFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})
const fmtDay = (iso: string) => dayFormat.format(new Date(`${iso}T00:00:00Z`))
const fmtNum = (n: number) => n.toLocaleString('en-US')

function ChartTooltip({ active, payload, label }: Partial<TooltipContentProps<number, string>>) {
  if (!active || !payload?.length) return null
  return (
    <div className="border-border bg-surface shadow-pop rounded-md border px-3 py-2 text-[12.5px]">
      <p className="mb-1 font-medium">{typeof label === 'string' ? fmtDay(label) : label}</p>
      {payload.map((p) => (
        <p key={String(p.dataKey)} className="flex items-center gap-2">
          <span className="size-2 rounded-sm" style={{ background: p.color }} aria-hidden />
          <span className="text-muted-foreground">{p.name}</span>
          <span className="tabular ml-auto font-medium">{fmtNum(Number(p.value))}</span>
        </p>
      ))}
    </div>
  )
}

function Legend({
  series,
}: {
  series: ReadonlyArray<{ key: string; label: string; color: string }>
}) {
  return (
    <ul className="mb-3 flex flex-wrap gap-4 text-[12.5px]" aria-label="Legend">
      {series.map((s) => (
        <li key={s.key} className="text-muted-foreground flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: s.color }} aria-hidden />
          {s.label}
        </li>
      ))}
    </ul>
  )
}

const WEEKLY_SERIES = [
  { key: 'scheduled', label: 'Scheduled', color: 'var(--series-1)' },
  { key: 'approved', label: 'Approved', color: 'var(--series-2)' },
  { key: 'published', label: 'Published', color: 'var(--series-3)' },
] as const

export interface WeeklyPoint {
  week: string
  scheduled: number
  approved: number
  published: number
}

/** Posts per week by workflow stage. Same unit (posts), so one axis, grouped bars. */
export function WeeklyChart({ data }: { data: WeeklyPoint[] }) {
  return (
    <figure>
      <Legend series={WEEKLY_SERIES} />
      <div className="h-56" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 4, right: 4, bottom: 0, left: -20 }}
            barCategoryGap="22%"
            barGap={2}
          >
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis
              dataKey="week"
              tickFormatter={fmtDay}
              tickLine={false}
              axisLine={false}
              tick={AXIS_TICK}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              width={44}
              tick={AXIS_TICK}
            />
            <Tooltip cursor={{ fill: 'var(--surface-muted)' }} content={<ChartTooltip />} />
            {WEEKLY_SERIES.map((s) => (
              <Bar
                key={s.key}
                dataKey={s.key}
                name={s.label}
                fill={s.color}
                radius={[4, 4, 0, 0]}
                maxBarSize={18}
                animationDuration={700}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>Posts per week by stage</caption>
        <thead>
          <tr>
            <th>Week of</th>
            {WEEKLY_SERIES.map((s) => (
              <th key={s.key}>{s.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.week}>
              <td>{fmtDay(d.week)}</td>
              <td>{d.scheduled}</td>
              <td>{d.approved}</td>
              <td>{d.published}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

/** One measure over time (impressions or engagements). A single series needs no legend box. */
export function MetricAreaChart({
  data,
  dataKey,
  label,
}: {
  data: Array<{ date: string } & Record<string, number | string>>
  dataKey: string
  label: string
}) {
  const gradientId = `grad-${dataKey}`
  return (
    <figure>
      <div className="h-52" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 6, right: 6, bottom: 0, left: -12 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--series-1)" stopOpacity={0.22} />
                <stop offset="100%" stopColor="var(--series-1)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis
              dataKey="date"
              tickFormatter={fmtDay}
              tickLine={false}
              axisLine={false}
              tick={AXIS_TICK}
              minTickGap={24}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={52}
              tick={AXIS_TICK}
              tickFormatter={(n: number) =>
                n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(n)
              }
            />
            <Tooltip
              cursor={{ stroke: 'var(--border-strong)', strokeDasharray: '3 3' }}
              content={<ChartTooltip />}
            />
            <Area
              type="monotoneX"
              dataKey={dataKey}
              name={label}
              stroke="var(--series-1)"
              strokeWidth={2}
              fill={`url(#${gradientId})`}
              activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--surface)' }}
              animationDuration={700}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>{label} per day</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.date}>
              <td>{fmtDay(d.date)}</td>
              <td>{d[dataKey]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

/** Horizontal bars with direct value labels: one measure across channels. */
export function ChannelBars({
  data,
}: {
  data: Array<{ label: string; value: number; rate: string }>
}) {
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <ul className="space-y-3">
      {data.map((d) => (
        <li key={d.label} className="grid grid-cols-[88px_1fr_auto] items-center gap-3 text-[13px]">
          <span className="truncate font-medium">{d.label}</span>
          <span className="bg-surface-muted h-2.5 overflow-hidden rounded-full">
            <span
              className="block h-full rounded-full transition-[width] duration-700"
              style={{ width: `${(d.value / max) * 100}%`, background: 'var(--series-1)' }}
            />
          </span>
          <span className="tabular text-muted-foreground text-right text-[12.5px]">
            <span className="text-foreground font-medium">{fmtNum(d.value)}</span> · {d.rate}
          </span>
        </li>
      ))}
    </ul>
  )
}
