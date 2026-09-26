import type { BlockList, EvaluationContext } from './types'

export const context: EvaluationContext = { now: Date.UTC(2026, 8, 25, 12), signals: {} }

export function list(overrides: Partial<BlockList> = {}): BlockList {
  return {
    id: 'test',
    mode: 'hard',
    enforceWhen: { always: true },
    patterns: ['example.com'],
    exceptions: [],
    ...overrides,
  }
}
