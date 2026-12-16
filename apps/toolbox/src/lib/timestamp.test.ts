import { describe, expect, it } from 'vitest'
import { formatTimestamp, parseTimestamp, type ParseOptions } from './timestamp'

// Tests default to a UTC "local" zone; zone-specific tests pass their own.
function parse(input: string, options: Partial<ParseOptions> = {}) {
  return parseTimestamp(input, { timeZone: 'UTC', ...options })
}

function ok(input: string, options: Partial<ParseOptions> = {}) {
  const result = parse(input, options)
  if (!result.ok) throw new Error(result.message)
  return result
}

describe('numeric input', () => {
  it('treats values below 1e11 as seconds and larger as milliseconds', () => {
    expect(ok('99999999999')).toMatchObject({ ms: 99_999_999_999_000, assumed: 'seconds' })
    expect(ok('100000000000')).toMatchObject({ ms: 100_000_000_000, assumed: 'milliseconds' })
    expect(ok('-99999999999')).toMatchObject({ assumed: 'seconds' })
    expect(ok('-100000000000')).toMatchObject({ assumed: 'milliseconds' })
  })

  it('lets the unit be overridden', () => {
    expect(ok('1700000000', { unit: 'milliseconds' })).toMatchObject({
      ms: 1_700_000_000,
      assumed: 'seconds',
      unit: 'milliseconds',
    })
    expect(ok('1700000000000', { unit: 'seconds' })).toMatchObject({ unit: 'seconds' })
  })

  it('accepts negative and decimal values', () => {
    expect(ok('-1').ms).toBe(-1000)
    expect(ok('1700000000.123').ms).toBe(1_700_000_000_123)
    expect(ok('0').ms).toBe(0)
  })

  it('rejects values outside the date range', () => {
    expect(parse('8640000000000001').ok).toBe(false)
    expect(parse('9'.repeat(400)).ok).toBe(false)
    expect(ok('8640000000000000').ms).toBe(8.64e15)
    expect(parse('8640000000001', { unit: 'seconds' }).ok).toBe(false)
  })
})

describe('ISO 8601 input', () => {
  it('parses Z, offsets, fractions, and a space separator', () => {
    expect(ok('2023-11-14T22:13:20Z').ms).toBe(1_700_000_000_000)
    expect(ok('2023-11-15T00:13:20+02:00').ms).toBe(1_700_000_000_000)
    expect(ok('2023-11-14T17:13:20-0500').ms).toBe(1_700_000_000_000)
    expect(ok('2023-11-14T22:13:20.5Z').ms).toBe(1_700_000_000_500)
    expect(ok('2023-11-14 22:13Z').ms).toBe(1_699_999_980_000)
  })

  it('truncates fractions beyond milliseconds without carrying into the next second', () => {
    expect(ok('2023-11-14T23:59:59.9996Z').ms).toBe(Date.UTC(2023, 10, 14, 23, 59, 59, 999))
    expect(ok('2023-11-14T22:13:20.1234567Z').ms).toBe(1_700_000_000_123)
  })

  it('marks explicit zones as not zoneless and ignores the zoneless choice', () => {
    const ny = { timeZone: 'America/New_York' }
    expect(ok('2023-11-14T22:13:20Z', ny)).toMatchObject({
      ms: 1_700_000_000_000,
      zoneless: false,
    })
    expect(ok('2023-11-14T22:13:20Z', { ...ny, zoneless: 'utc' }).ms).toBe(1_700_000_000_000)
  })

  it('reads a zoneless date-time as local time by default', () => {
    expect(ok('2023-11-14T17:13:20', { timeZone: 'America/New_York' })).toMatchObject({
      ms: 1_700_000_000_000,
      kind: 'iso',
      zoneless: true,
    })
    expect(ok('2023-07-01T12:00', { timeZone: 'Europe/Berlin' }).ms).toBe(Date.UTC(2023, 6, 1, 10))
    expect(ok('2023-11-15T03:43:20', { timeZone: 'Asia/Kolkata' }).ms).toBe(1_700_000_000_000)
  })

  it('reads a zoneless date-time as UTC when asked', () => {
    const result = ok('2023-11-14T22:13:20', { timeZone: 'America/New_York', zoneless: 'utc' })
    expect(result).toMatchObject({ ms: 1_700_000_000_000, zoneless: true })
  })

  it('reads a date-only value as local or UTC midnight', () => {
    expect(ok('2023-11-14')).toMatchObject({ ms: 1_699_920_000_000, zoneless: true })
    expect(ok('2023-11-14', { timeZone: 'America/New_York' }).ms).toBe(Date.UTC(2023, 10, 14, 5))
    expect(ok('2023-11-14', { timeZone: 'America/New_York', zoneless: 'utc' }).ms).toBe(
      1_699_920_000_000,
    )
  })

  it('reports a local time skipped by a clock change and reads it after the change', () => {
    // New York skipped 02:00–03:00 on 2024-03-10; 02:30 EST is 03:30 EDT.
    const result = ok('2024-03-10T02:30', { timeZone: 'America/New_York' })
    expect(result).toMatchObject({ ms: Date.UTC(2024, 2, 10, 7, 30), clockChange: 'skipped' })
  })

  it('reports a repeated local time and picks the earlier instant', () => {
    // New York repeated 01:00–02:00 on 2024-11-03; the first 01:30 is EDT.
    const result = ok('2024-11-03T01:30', { timeZone: 'America/New_York' })
    expect(result).toMatchObject({ ms: Date.UTC(2024, 10, 3, 5, 30), clockChange: 'repeated' })
  })

  it('reports no clock change on ordinary local times', () => {
    expect(ok('2024-03-10T04:00', { timeZone: 'America/New_York' })).not.toHaveProperty(
      'clockChange',
    )
  })

  it('handles local times in the earliest years', () => {
    expect(new Date(ok('0000-01-01T00:00', { timeZone: 'UTC' }).ms).toISOString()).toBe(
      '0000-01-01T00:00:00.000Z',
    )
  })

  it('rejects impossible dates and times', () => {
    for (const bad of ['2023-02-30', '2023-13-01', '2023-11-14T24:00:00Z', '2023-11-14T10:61Z']) {
      expect(parse(bad).ok).toBe(false)
    }
  })

  it('handles years below 100 without a 1900s shift', () => {
    expect(new Date(ok('0050-01-01').ms).toISOString()).toBe('0050-01-01T00:00:00.000Z')
  })
})

describe('invalid strings', () => {
  it.each([
    '',
    '   ',
    'hello',
    'Nov 14, 2023',
    '11/14/2023',
    '1e9',
    '0x10',
    '12abc',
    '2023-11-14T',
  ])('rejects %j with an example', (input) => {
    const result = parse(input)
    expect(result.ok).toBe(false)
    expect(!result.ok && result.message).toContain('2023-11-14T22:13:20Z')
  })
})

describe('formatting', () => {
  const now = 1_700_000_000_000

  it('formats every field for a fixed zone', () => {
    expect(formatTimestamp(1_700_000_000_000, now, 'UTC')).toEqual({
      iso: '2023-11-14T22:13:20.000Z',
      local: 'Nov 14, 2023, 22:13:20 Coordinated Universal Time',
      seconds: '1700000000',
      milliseconds: '1700000000000',
      relative: 'now',
    })
    expect(formatTimestamp(1_700_000_000_123, now, 'America/New_York').local).toBe(
      'Nov 14, 2023, 17:13:20 Eastern Standard Time',
    )
    expect(formatTimestamp(1_700_000_000_123, now, 'UTC').seconds).toBe('1700000000.123')
  })

  it('describes past and future', () => {
    const day = 86_400_000
    const relative = (ms: number) => formatTimestamp(ms, now, 'UTC').relative
    expect(relative(now - 3 * day)).toBe('3 days ago')
    expect(relative(now + 3 * day)).toBe('in 3 days')
    expect(relative(now - 5 * 60_000)).toBe('5 minutes ago')
    expect(relative(now + 2 * 3_600_000)).toBe('in 2 hours')
    expect(relative(now - 10_000)).toBe('10 seconds ago')
    expect(relative(now - 400 * day)).toBe('last year')
    expect(relative(now + 60 * day)).toBe('in 2 months')
    expect(relative(now - day)).toBe('yesterday')
  })
})
