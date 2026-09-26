import type { BreakSuggestion, HealthyBreakSettings } from '../types'

export const DEFAULT_BREAK_SUGGESTIONS: BreakSuggestion[] = [
  { id: 'water', label: 'Water', enabled: true, builtIn: true },
  { id: 'stretch', label: 'Stretch', enabled: true, builtIn: true },
  { id: 'walk', label: 'Walk', enabled: true, builtIn: true },
  { id: 'distance', label: 'Look into the distance', enabled: true, builtIn: true },
]

export const DEFAULT_HEALTHY_BREAK_SETTINGS: HealthyBreakSettings = {
  enabled: false,
  openBreakTab: true,
  notificationLevel: 'normal',
  suggestions: DEFAULT_BREAK_SUGGESTIONS,
}

export function normalizeHealthyBreakSettings(value?: Partial<HealthyBreakSettings>) {
  const suggestions = Array.isArray(value?.suggestions)
    ? value.suggestions
        .filter((item) => item && typeof item.label === 'string' && item.label.trim())
        .slice(0, 20)
        .map((item) => ({
          id: String(item.id),
          label: item.label.trim().slice(0, 50),
          enabled: Boolean(item.enabled),
          builtIn: Boolean(item.builtIn),
        }))
    : DEFAULT_BREAK_SUGGESTIONS

  return {
    ...DEFAULT_HEALTHY_BREAK_SETTINGS,
    ...value,
    suggestions,
  } satisfies HealthyBreakSettings
}
