# @browserbits/blocker-core

Pure, dependency-free blocking policy for HTTP(S) top-level navigation. Source is
bundled by each consuming extension; separate installations share no state.
There are no Chrome calls, timers, persistence, or pomodoro concepts here.

## Example

```ts
import { parsePolicy, evaluate, compileToDnr, nextTransition } from '@browserbits/blocker-core'

const policy = parsePolicy(
  [
    {
      id: 'distractions',
      mode: 'hard',
      enforceWhen: { signal: 'timer.phase', in: ['focus'] },
      patterns: ['reddit.com'],
      exceptions: ['reddit.com/r/programming'],
    },
  ],
  { 'timer.phase': ['focus', 'break', 'idle'] },
)

// The host supplies one consistent time/signal snapshot for every operation.
const context = {
  now: 1790352000000,
  signals: { 'timer.phase': 'focus' },
  tabId: 12,
}

evaluate('https://reddit.com/r/programming', policy, context)
// { mode: 'allow', reason: 'exception', match: { ... } }

const rules = compileToDnr(policy, context, [], {}) // hard block fallback
const wakeup = nextTransition(policy, context) // null: only host signals can change
```

## Public API

All functions and types are named exports from the package root.

| Function                                         | Contract                                                                                                                                             |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `parsePolicy(input, signals)`                    | Parse an unknown array of lists into an owned, deeply frozen policy. Errors include field paths.                                                     |
| `validateContext(context, signals)`              | Require a valid timestamp and exactly one declared value for every declared signal.                                                                  |
| `parsePattern(input)`                            | Normalize a DNS hostname and optional path with WHATWG URL serialization.                                                                            |
| `matchesPattern(url, parsedPattern)`             | Match HTTP(S) URLs, ignoring query and fragment.                                                                                                     |
| `isEnforced(condition, context)`                 | Evaluate a validated condition; require all referenced signals, including masked branches. Use `validateContext` first to check signal declarations. |
| `evaluate(url, policy, context, grants?)`        | Return an allow/hard/soft decision, with reason and winning match. Invalid and unsupported URLs return allow.                                        |
| `createGrant(input)`                             | Require a soft decision, tab ID, caller-supplied ID, and positive duration. Return a grant bound to that list and its referenced signals.            |
| `reconcileGrants({ grants, previous, next })`    | Retain valid grants across policy/context changes. Persist this result before evaluating or compiling.                                               |
| `compileToDnr(policy, context, grants, options)` | Return dynamic/session rule templates without numeric rule IDs.                                                                                      |
| `nextTransition(policy, context, grants?)`       | Return `{ at, kind }` for a conservative wakeup, or null if none is known.                                                                           |

Policy-consuming operations require a policy from `parsePolicy`. The standalone
condition helper accepts a validated condition; it cannot check declared signal
values without the declaration registry. Runtime signal initialization and
paused-phase interpretation belong to the host.

## Matching and precedence

Patterns accept DNS hostnames, including single-label names and IDNs, with an
optional path. Hosts are lowercase ASCII after URL normalization, with a final
DNS dot removed. IP literals, schemes, ports, credentials, wildcards, queries,
fragments, whitespace and backslashes are rejected. A hostname matches itself
and subdomains on any HTTP(S) port. Path characters such as `@`, `:` and `+` are
literal; no user regex is accepted.

Path prefixes are case-sensitive serialized path strings. `/news` also matches
`/newsletter`; `/%2F` differs from both `/%2f` and `//`. Dot segments and Unicode
are normalized by the URL parser. A bare hostname has an empty path prefix;
`example.com/` is a more specific explicit root-path pattern.

Only enforced lists contribute candidates. Exceptions compete globally, even
when their own list has no matching blocking pattern. Compare hostname label
count, then path-prefix length, then exception > hard > soft. Otherwise the
lexically smaller list ID and normalized pattern win. Input order is irrelevant.
This is lexical DNS specificity, without a public-suffix database.

## Schedules and time

Every time comes from an explicit Unix millisecond timestamp. Schedule weekdays
are `0 = Sunday` through `6 = Saturday`. Ranges include their start and exclude
their end. Overnight ranges belong to their starting weekday: Friday 22:00–06:00
includes Saturday before 06:00. Equal endpoints and empty selections are errors.

Schedules use the execution environment's local timezone. Missing DST minutes
never occur; repeated minutes match twice. Transition searches advance through
actual minute boundaries, so clock jumps can enter or leave a range even when
the written endpoint never occurs. This targets contemporary minute-aligned
civil-time offsets, not historical second-resolution timezone transitions.

`nextTransition` searches eight days, includes future grant expiries, and may
wake at a schedule leaf boundary masked by a surrounding condition. If no
schedule boundary is found, it returns an eight-day `recheck` checkpoint. It
does not predict host signal changes. `null` is not a promise about future host
signals, clock changes, or timezone changes.

## Grant lifecycle

A grant bypasses only the winning soft pattern in its original tab. It has no
effect against a different winning candidate, including a hard rule or a more
specific soft rule. Overlapping grants choose the lexically smallest grant ID.
IDs must be unique in the collection supplied to the compiler.

The grant stores its list snapshot and referenced signal values. Editing that
list, changing a referenced signal (even to another enforced value), ending
enforcement, or reaching expiry invalidates it. Unrelated list/signal changes
preserve it. Reconciliation also revokes grants on backward clock movement.
Grant bindings are consistency checks for trusted persisted state, not signatures.

Scheduled grants are clamped to a known enforcement end within the eight-day
search horizon; otherwise they keep the requested expiry. Future wakeups and
reconciliation still invalidate them if enforcement ends later. Validation
checks the elapsed scheduled interval for missed stops/starts after worker
suspension, including gaps longer than eight days. Its work is proportional to
elapsed minutes for scheduled grants; typical short interstitial grants are cheap.

The adapter must reconcile **each** relevant host event in order and persist
the retained collection. Comparing two snapshots cannot reveal an unreported
signal change away and back. Removed grants must not be reintroduced from old
snapshots. On browser restart or extension update, discard grants consistently
with Chrome session-rule lifetime; worker suspension alone should preserve them.

## DNR adapter boundary

Templates contain `key`, `priority`, `action`, `condition`, and decision
`metadata`. The adapter must strip `key`/`metadata`, assign a stable numeric ID
per key, and submit the resulting rules to Chrome. Keys survive input reordering;
priorities are deterministic but may change when the candidate set changes.
Diff the entire rule body, not just its key.

Rules target `main_frame` requests. The compiler generates escaped, anchored
regex filters to preserve hostname boundaries, optional ports, and case-sensitive
paths. All policy candidates have explicit priorities. A tab grant occupies the
priority immediately above its own soft candidate and below the next candidate,
so Chrome's native allow precedence cannot accidentally override a hard winner.

Options accept `hardRedirectUrl` and `softRedirectUrl`: absolute HTTP(S),
`chrome-extension:`, or `moz-extension:` URLs. Without a hard destination, hard rules use `block`.
An enforced soft pattern requires its destination; compilation throws otherwise.
The adapter owns destination pages, original-navigation handoff, permissions,
web-accessible resources, rule quotas, regex support checks, and redirect-loop
prevention. The core does not silently weaken policy to fit browser limits.

All blocking rules remain installed alongside temporary session allows. Chrome
does not enforce the timestamps embedded in core grant records: the adapter must
remove expired session rules, recompile at transitions, and sweep tabs. Alarm
delivery, worker startup, and rule updates are asynchronous, so this core alone
does not guarantee zero-latency browser enforcement.

Use one adapter update path: reconcile grants, compile, diff/apply rules, sweep
tabs, and schedule the next wakeup. Re-evaluate on signals, list edits, alarms,
startup/resume, timezone changes, and clock changes. Persist state and serialize
updates in that adapter. Anti-bypass edits and settings UI are later phases.

## Verification

Co-located Vitest tests run in Node. Independent DNR simulation applies emitted
filters and priorities without reusing the core matcher. Timezone subprocesses
cover UTC, America/Los_Angeles, and Australia/Lord_Howe, including one-hour and
half-hour DST changes. No runtime dependencies or Chrome typings are required.

Simulation establishes evaluator/compiler consistency; it does not validate
Chrome's RE2 implementation, permissions, network behavior, or installation.
Those are phase 2 integration checks.
