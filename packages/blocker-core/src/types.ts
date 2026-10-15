export type SignalDefinitions = Readonly<Record<string, readonly string[]>>

export interface Schedule {
  readonly days: readonly number[]
  readonly start: string
  readonly end: string
}

export type Condition =
  | { readonly always: true }
  | { readonly never: true }
  | { readonly signal: string; readonly in: readonly string[] }
  | { readonly schedule: Schedule }
  | { readonly all: readonly Condition[] }
  | { readonly any: readonly Condition[] }
  | { readonly not: Condition }

export interface BlockList {
  readonly id: string
  readonly mode: 'hard' | 'soft'
  readonly enforceWhen: Condition
  readonly patterns: readonly string[]
  readonly exceptions: readonly string[]
}

/** Construct with parsePolicy; lists and signal declarations are validated together. */
export interface Policy {
  readonly lists: readonly BlockList[]
  readonly signals: SignalDefinitions
}

export interface EvaluationContext {
  readonly now: number
  readonly signals: Readonly<Record<string, string>>
}

export interface NavigationContext extends EvaluationContext {
  readonly tabId?: number
}

export interface ParsedPattern {
  readonly hostname: string
  readonly pathPrefix: string
  readonly normalized: string
  readonly hostnameDepth: number
}

export interface Match {
  readonly listId: string
  readonly pattern: string
}

export type Decision =
  | { readonly mode: 'hard'; readonly reason: 'pattern'; readonly match: Match }
  | { readonly mode: 'soft'; readonly reason: 'pattern'; readonly match: Match }
  | { readonly mode: 'allow'; readonly reason: 'exception'; readonly match: Match }
  | {
      readonly mode: 'allow'
      readonly reason: 'grant'
      readonly match: Match
      readonly grantId: string
    }
  | { readonly mode: 'allow'; readonly reason: 'no-match' | 'invalid-url' | 'unsupported-url' }

export interface Grant {
  readonly id: string
  readonly listId: string
  readonly pattern: string
  readonly tabId: number
  readonly issuedAt: number
  readonly expiresAt: number
  /** Canonical list snapshot, not a cryptographic signature. */
  readonly listBinding: string
  readonly signalBinding: string
}

export interface CreateGrantInput {
  readonly id: string
  readonly url: string
  readonly policy: Policy
  readonly context: NavigationContext
  readonly durationMs: number
}

export interface ReconcileGrantsInput {
  readonly grants: readonly Grant[]
  readonly previous: { readonly policy: Policy; readonly context: EvaluationContext }
  readonly next: { readonly policy: Policy; readonly context: EvaluationContext }
}

export interface DnrCompileOptions {
  /** Absolute HTTP(S), chrome-extension, or moz-extension URL, resolved by the adapter. */
  readonly hardRedirectUrl?: string
  readonly softRedirectUrl?: string
}

export interface DnrRuleTemplate {
  readonly key: string
  readonly priority: number
  readonly action:
    | { readonly type: 'allow' }
    | { readonly type: 'block' }
    | { readonly type: 'redirect'; readonly redirect: { readonly url: string } }
  readonly condition: {
    readonly regexFilter: string
    readonly isUrlFilterCaseSensitive: true
    readonly resourceTypes: readonly ['main_frame']
    readonly tabIds?: readonly number[]
  }
  readonly metadata: {
    readonly mode: 'allow' | 'hard' | 'soft'
    readonly match: Match
    readonly grantId?: string
  }
}

export interface DnrPlan {
  readonly dynamic: readonly DnrRuleTemplate[]
  readonly session: readonly DnrRuleTemplate[]
}

export interface NextWakeup {
  readonly at: number
  readonly kind: 'transition' | 'recheck'
}
