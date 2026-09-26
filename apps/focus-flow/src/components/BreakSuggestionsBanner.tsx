import type { BreakSuggestion } from '../types'

interface Props {
  suggestions: BreakSuggestion[]
}

export function BreakSuggestionsBanner({ suggestions }: Props) {
  const enabled = suggestions.filter((suggestion) => suggestion.enabled)

  return (
    <div className="break-suggestions-banner">
      <span className="break-suggestions-label">Take a break</span>
      <span className="break-suggestions-text">
        {enabled.length > 0
          ? enabled.map((suggestion) => suggestion.label).join(' · ')
          : 'Look away from the screen.'}
      </span>
    </div>
  )
}
