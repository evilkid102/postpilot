/** Calendar helpers. All functions work in the viewer's local time zone. */

/** YYYY-MM-DD for a local date. */
export function dayKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function parseDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y!, m! - 1, d!)
}

/** Weeks (Monday first) covering the month that contains `anchor`: 4–6 rows of 7 days. */
export function monthGrid(anchor: Date): Date[][] {
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1)
  const offset = (first.getDay() + 6) % 7 // Monday = 0
  const lastOfMonth = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0)
  const weeks: Date[][] = []
  let day = 1 - offset
  while (new Date(first.getFullYear(), first.getMonth(), day) <= lastOfMonth) {
    const week: Date[] = []
    for (let i = 0; i < 7; i++) week.push(new Date(first.getFullYear(), first.getMonth(), day++))
    weeks.push(week)
  }
  return weeks
}

/** Moves a timestamp to another local day, keeping its local time of day. */
export function moveToDay(iso: string, targetDay: string): string {
  const source = new Date(iso)
  const target = parseDayKey(targetDay)
  target.setHours(source.getHours(), source.getMinutes(), 0, 0)
  return target.toISOString()
}

/** Time for a post dropped on a day it had no time for yet: 10:00 local by default. */
export function defaultTimeOn(targetDay: string, hour = 10): string {
  const target = parseDayKey(targetDay)
  target.setHours(hour, 0, 0, 0)
  return target.toISOString()
}

/** Parses "2026-03" style month params; falls back to the current month. */
export function parseMonthParam(value: string | undefined, now = new Date()): Date {
  const match = /^(\d{4})-(\d{2})$/.exec(value ?? '')
  const month = match ? Number(match[2]) : 0
  if (!match || month < 1 || month > 12) return new Date(now.getFullYear(), now.getMonth(), 1)
  return new Date(Number(match[1]), month - 1, 1)
}

export function monthParam(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function addMonths(date: Date, n: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + n, 1)
}
