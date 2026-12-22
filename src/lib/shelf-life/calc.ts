// Remaining shelf life at arrival. Pure and deterministic.
// DEFAULT_MIN_PCT is a configurable assumption, not a verified rule: the importer can change it,
// and the page tells the visitor to confirm the figure with the authority before shipping.
export const DEFAULT_MIN_PCT = 50

const DAY = 86_400_000
const parse = (s: string): number | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  if (!m) return null
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3])
  return Number.isFinite(t) ? t : null
}
export const fmtDate = (t: number) => new Date(t).toISOString().slice(0, 10)

export function addMonths(iso: string, months: number): string | null {
  const t = parse(iso)
  if (t === null || !Number.isFinite(months) || months <= 0) return null
  const d = new Date(t)
  d.setUTCMonth(d.getUTCMonth() + Math.floor(months))
  return fmtDate(d.getTime())
}

export type ShelfResult =
  | { state: 'incomplete' }
  | { state: 'invalid'; reason: 'order' }
  | { state: 'expired'; expiry: string }
  | { state: 'ok' | 'fail'; totalDays: number; remainingDays: number; pct: number; minPct: number; latestArrival: string; marginDays: number }

export function shelfLife(prod: string, expiry: string, arrival: string, minPct: number): ShelfResult {
  const p = parse(prod), e = parse(expiry), a = parse(arrival)
  if (p === null || e === null || a === null) return { state: 'incomplete' }
  if (e <= p) return { state: 'invalid', reason: 'order' }
  if (a >= e) return { state: 'expired', expiry }
  const total = Math.round((e - p) / DAY)
  const remaining = Math.round((e - a) / DAY)
  const pct = (remaining / total) * 100
  const min = Math.min(100, Math.max(1, minPct || DEFAULT_MIN_PCT))
  const latest = e - Math.ceil((min / 100) * (e - p) / DAY) * DAY
  return {
    state: pct >= min ? 'ok' : 'fail', totalDays: total, remainingDays: remaining, pct, minPct: min,
    latestArrival: fmtDate(latest), marginDays: Math.round((latest - a) / DAY),
  }
}
