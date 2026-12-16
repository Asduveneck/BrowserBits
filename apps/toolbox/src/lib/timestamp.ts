// Pure timestamp conversion. Callers pass the clock and time zone explicitly;
// nothing in this module reads either.

export type TimestampUnit = 'seconds' | 'milliseconds'

const MAX_DATE_MS = 8.64e15
// Numbers with an absolute value below this are read as seconds.
const SECONDS_LIMIT = 100_000_000_000

const INPUT_EXAMPLES =
  '1700000000, 1700000000000, 2023-11-14T22:13:20Z, 2023-11-14T22:13:20, or 2023-11-14'

// How to read an ISO value that has no Z or offset (including date-only).
export type ZonelessReading = 'local' | 'utc'

export type ParseOptions = {
  // The zone that "local" means.
  timeZone: string
  // Replaces the seconds/milliseconds guess for numeric input.
  unit?: TimestampUnit
  // Defaults to local.
  zoneless?: ZonelessReading
}

// A local time that clocks skipped (spring forward) or passed twice (fall back).
type ClockChange = 'skipped' | 'repeated'

type ParsedTimestamp =
  | { ok: true; ms: number; kind: 'number'; assumed: TimestampUnit; unit: TimestampUnit }
  | { ok: true; ms: number; kind: 'iso'; zoneless: boolean; clockChange?: ClockChange }
  | { ok: false; message: string }

const NUMBER = /^-?\d+(\.\d+)?$/
// Date-only, or date-time with an optional Z or offset.
const ISO =
  /^(\d{4})-(\d{2})-(\d{2})(?:[Tt ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(?:([Zz])|([+-])(\d{2}):?(\d{2}))?)?$/

const outOfRange = {
  ok: false,
  message: 'That date is outside the supported range (±8.64e15 ms).',
} as const

export function parseTimestamp(input: string, options: ParseOptions): ParsedTimestamp {
  const { timeZone, zoneless = 'local' } = options
  const text = input.trim()
  if (NUMBER.test(text)) {
    const value = Number(text)
    const assumed: TimestampUnit = Math.abs(value) < SECONDS_LIMIT ? 'seconds' : 'milliseconds'
    const unit = options.unit ?? assumed
    const ms = Math.round(unit === 'seconds' ? value * 1000 : value)
    if (!Number.isFinite(ms) || Math.abs(ms) > MAX_DATE_MS) return outOfRange
    return { ok: true, ms, kind: 'number', assumed, unit }
  }
  const match = ISO.exec(text)
  if (match) {
    const [, y, mo, d, h = '00', mi = '00', s = '00', frac = '', z, sign, oh = '00', om = '00'] =
      match
    const date = new Date(0)
    date.setUTCFullYear(Number(y), Number(mo) - 1, Number(d))
    // Truncate to milliseconds: rounding .9996 up would carry into the next second.
    date.setUTCHours(Number(h), Number(mi), Number(s), Number(frac.slice(0, 3).padEnd(3, '0')))
    const valid =
      date.getUTCFullYear() === Number(y) &&
      date.getUTCMonth() === Number(mo) - 1 &&
      date.getUTCDate() === Number(d) &&
      Number(h) < 24 &&
      Number(mi) < 60 &&
      Number(s) < 60 &&
      Number(oh) < 24 &&
      Number(om) < 60
    // A four-digit year cannot leave the date range, so ISO input needs no range check.
    if (valid) {
      // The written fields, read as if they were UTC.
      const wall = date.getTime()
      if (z || sign) {
        const offset = (sign === '-' ? -1 : 1) * (Number(oh) * 60 + Number(om))
        return { ok: true, ms: wall - offset * 60_000, kind: 'iso', zoneless: false }
      }
      if (zoneless === 'utc') return { ok: true, ms: wall, kind: 'iso', zoneless: true }
      return { ok: true, kind: 'iso', zoneless: true, ...fromLocalTime(wall, timeZone) }
    }
  }
  return {
    ok: false,
    message: `Not a recognized timestamp. Accepted input: ${INPUT_EXAMPLES}.`,
  }
}

const DAY_MS = 86_400_000

// Converts wall-clock fields (encoded as if UTC) in `timeZone` to an instant.
// Near a clock change the zone has two offsets: try both. A time valid under
// both is repeated (the earlier instant wins); one valid under neither was
// skipped and is read with the offset from before the change, so 02:30 on a
// spring-forward night becomes 03:30. This matches JavaScript's own rule.
function fromLocalTime(wall: number, timeZone: string): { ms: number; clockChange?: ClockChange } {
  const before = offsetAt(wall - DAY_MS, timeZone)
  const after = offsetAt(wall + DAY_MS, timeZone)
  const valid = [...new Set([before, after])]
    .map((offset) => wall - offset)
    .filter((ms) => offsetAt(ms, timeZone) === wall - ms)
    .sort((a, b) => a - b)
  if (valid.length === 0) return { ms: wall - before, clockChange: 'skipped' }
  if (valid.length > 1) return { ms: valid[0], clockChange: 'repeated' }
  return { ms: valid[0] }
}

// The zone's UTC offset in ms at `ms` (whole seconds; historical offsets can
// have seconds), from the wall-clock fields Intl reports for that instant.
function offsetAt(ms: number, timeZone: string): number {
  const whole = ms - (((ms % 1000) + 1000) % 1000)
  const parts: Record<string, string> = {}
  for (const { type, value } of new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    era: 'short',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(new Date(whole))) {
    parts[type] = value
  }
  const year = parts.era === 'BC' ? 1 - Number(parts.year) : Number(parts.year)
  const wall = new Date(0)
  wall.setUTCFullYear(year, Number(parts.month) - 1, Number(parts.day))
  wall.setUTCHours(Number(parts.hour), Number(parts.minute), Number(parts.second))
  return wall.getTime() - whole
}

type FormattedTimestamp = {
  iso: string
  local: string
  seconds: string
  milliseconds: string
  relative: string
}

// `ms` must already be within the date range (parseTimestamp guarantees it).
export function formatTimestamp(ms: number, now: number, timeZone: string): FormattedTimestamp {
  const local = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
    timeZoneName: 'long',
  }).format(new Date(ms))
  return {
    iso: new Date(ms).toISOString(),
    local,
    seconds: String(ms / 1000),
    milliseconds: String(ms),
    relative: describeRelative(ms, now),
  }
}

function describeRelative(ms: number, now: number): string {
  const formatter = new Intl.RelativeTimeFormat('en-US', { numeric: 'auto' })
  const diffSeconds = Math.trunc((ms - now) / 1000)
  const abs = Math.abs(diffSeconds)
  const days = Math.trunc(abs / 86_400)
  const sign = diffSeconds < 0 ? -1 : 1
  if (abs < 60) return formatter.format(diffSeconds, 'second')
  if (abs < 3600) return formatter.format(sign * Math.trunc(abs / 60), 'minute')
  if (abs < 86_400) return formatter.format(sign * Math.trunc(abs / 3600), 'hour')
  if (days < 30) return formatter.format(sign * days, 'day')
  if (days < 365) return formatter.format(sign * Math.trunc(days / 30), 'month')
  return formatter.format(sign * Math.trunc(days / 365), 'year')
}
