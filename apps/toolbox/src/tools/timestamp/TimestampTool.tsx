import { useState } from 'react'
import { CopyButton } from '../../components/CopyButton'
import { InputArea } from '../../components/InputArea'
import { StatusMessage } from '../../components/StatusMessage'
import {
  formatTimestamp,
  parseTimestamp,
  type TimestampUnit,
  type ZonelessReading,
} from '../../lib/timestamp'
import './timestamp.css'

type UnitChoice = 'auto' | TimestampUnit

export function TimestampTool() {
  const [input, setInput] = useState('')
  const [choice, setChoice] = useState<UnitChoice>('auto')
  const [zoneless, setZoneless] = useState<ZonelessReading>('local')
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const parsed = input.trim()
    ? parseTimestamp(input, {
        timeZone,
        unit: choice === 'auto' ? undefined : choice,
        zoneless,
      })
    : null
  const number = parsed?.ok && parsed.kind === 'number' ? parsed : null
  const iso = parsed?.ok && parsed.kind === 'iso' ? parsed : null
  const rows = parsed?.ok ? formatTimestamp(parsed.ms, Date.now(), timeZone) : null

  return (
    <>
      <InputArea label="Timestamp or ISO 8601 date" value={input} onChange={setInput} />
      <button className="timestamp-now" onClick={() => setInput(new Date().toISOString())}>
        Now
      </button>
      {!parsed && (
        <StatusMessage tone="info">
          Enter a Unix timestamp or an ISO 8601 date-time such as 2023-11-14T22:13:20Z.
        </StatusMessage>
      )}
      {number && (
        <fieldset>
          <legend>Unit</legend>
          {(['auto', 'seconds', 'milliseconds'] as const).map((value) => (
            <label className="radio-row" key={value}>
              <input
                type="radio"
                name="timestamp-unit"
                checked={choice === value}
                onChange={() => setChoice(value)}
              />
              {value === 'auto' ? `Auto-detect (${number.assumed})` : value}
            </label>
          ))}
        </fieldset>
      )}
      {iso?.zoneless && (
        <fieldset>
          <legend>No time zone given: read it as</legend>
          {(
            [
              ['local', `Local time (${timeZone})`],
              ['utc', 'UTC'],
            ] as const
          ).map(([value, label]) => (
            <label className="radio-row" key={value}>
              <input
                type="radio"
                name="timestamp-zoneless"
                checked={zoneless === value}
                onChange={() => setZoneless(value)}
              />
              {label}
            </label>
          ))}
        </fieldset>
      )}
      {iso?.clockChange === 'skipped' && (
        <StatusMessage tone="info">
          Clocks in {timeZone} skipped this time when they moved forward. It is read with the offset
          from before the change, so the result is later than written.
        </StatusMessage>
      )}
      {iso?.clockChange === 'repeated' && (
        <StatusMessage tone="info">
          This time happened twice in {timeZone} when clocks moved back. The earlier one is shown;
          add an offset to choose the later one.
        </StatusMessage>
      )}
      {parsed && !parsed.ok && <StatusMessage tone="error">{parsed.message}</StatusMessage>}
      {rows &&
        [
          ['ISO 8601 (UTC)', rows.iso],
          [`Local time (${timeZone})`, rows.local],
          ['Unix seconds', rows.seconds],
          ['Unix milliseconds', rows.milliseconds],
          ['Relative', rows.relative],
        ].map(([label, value]) => (
          <div className="timestamp-row" key={label}>
            <span className="eyebrow">{label}</span>
            <output className="timestamp-value">{value}</output>
            <CopyButton text={value} label={`Copy ${label}`} />
          </div>
        ))}
    </>
  )
}
