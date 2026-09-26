import { conditionMatches } from './conditions'
import { parsePattern } from './patterns'
import type { EvaluationContext, ParsedPattern, Policy } from './types'

export interface Candidate {
  readonly listId: string
  readonly pattern: ParsedPattern
  readonly mode: 'allow' | 'hard' | 'soft'
}

const modeRank = { soft: 0, hard: 1, allow: 2 }
const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

/** Ascending precedence; lexically smaller IDs/patterns win otherwise equal ties. */
export function compareCandidates(a: Candidate, b: Candidate): number {
  return (
    a.pattern.hostnameDepth - b.pattern.hostnameDepth ||
    a.pattern.pathPrefix.length - b.pattern.pathPrefix.length ||
    modeRank[a.mode] - modeRank[b.mode] ||
    compareText(b.listId, a.listId) ||
    compareText(b.pattern.normalized, a.pattern.normalized)
  )
}

export function candidates(policy: Policy, context: EvaluationContext): readonly Candidate[] {
  return policy.lists
    .flatMap((list): Candidate[] => {
      if (!conditionMatches(list.enforceWhen, context)) return []
      return [
        ...list.patterns.map((pattern) => ({
          listId: list.id,
          pattern: parsePattern(pattern),
          mode: list.mode,
        })),
        ...list.exceptions.map((pattern) => ({
          listId: list.id,
          pattern: parsePattern(pattern),
          mode: 'allow' as const,
        })),
      ]
    })
    .sort(compareCandidates)
}
