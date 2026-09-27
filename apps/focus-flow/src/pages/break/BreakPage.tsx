import { useHealthyBreaks } from '../../hooks/useHealthyBreaks'
import { useTimer } from '../../hooks/useTimer'
import { fmt } from '../../lib/format'

export function BreakPage() {
  const { state, pause, start, skip } = useTimer()
  const { settings } = useHealthyBreaks()
  const isBreak = state.mode !== 'work'
  const complete = !state.running && isBreak && state.remaining <= 0
  const suggestions = settings.suggestions.filter((item) => item.enabled)

  const closePage = async () => {
    const tab = await chrome.tabs.getCurrent()
    if (tab?.id != null) await chrome.tabs.remove(tab.id)
    else window.close()
  }

  const endBreak = async () => {
    if (isBreak) await skip()
    await closePage()
  }

  if (!isBreak) {
    return (
      <main className="break-page">
        <p className="break-eyebrow">Break complete</p>
        <h1>Return when you’re ready.</h1>
        <p className="break-subtitle">Your next focus session is waiting for you.</p>
        <button className="break-button" onClick={closePage}>
          Close
        </button>
      </main>
    )
  }

  return (
    <main className="break-page">
      <p className="break-eyebrow">{state.mode === 'long_break' ? 'Long break' : 'Take 5'}</p>
      <h1>{complete ? 'Return when you’re ready.' : 'Look away from the screen.'}</h1>
      <div className="break-time" aria-live="polite">
        {fmt(state.remaining)}
      </div>
      {suggestions.length > 0 && (
        <p className="break-suggestions">{suggestions.map((item) => item.label).join(' · ')}</p>
      )}
      <div className="break-actions">
        {!complete && (
          <button className="break-button" onClick={state.running ? pause : start}>
            {state.running ? 'Pause' : 'Start break'}
          </button>
        )}
        <button className="break-button secondary" onClick={endBreak}>
          {complete ? 'Close' : 'End break'}
        </button>
      </div>
    </main>
  )
}
