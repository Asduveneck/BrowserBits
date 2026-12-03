# Adversarial review

Use this procedure when the user requests a skeptical review, before merging a
substantial feature, or as the final review phase of `.ai/skills/agent-swarm.md`.
Review the change as a read-only reviewer. Do not edit files or fix findings
unless the user separately asks for implementation.

## Review process

1. Read the feature brief or acceptance criteria, root `AGENTS.md`, applicable
   nested `AGENTS.md` files, and the relevant implementation. Inspect the diff
   against its base; do not review only the author's summary.
2. Look for concrete ways the change can fail. Prioritize correctness,
   regressions, data loss, security/privacy, permissions, and compatibility over
   style or speculative redesign.
3. For a large change, use separate read-only reviewer roles only when their
   scopes are independent. For example:
   - **Behavior reviewer:** requirements, edge cases, and regressions.
   - **Security/platform reviewer:** permissions, MV3 lifecycle, message
     validation, privacy, and browser-specific behavior.
   - **Data reviewer:** storage schema, migrations, persistence, and recovery.
4. Ask reviewers to report only actionable findings. The lead verifies each
   claim against the code and relevant tests before presenting it. Disagreement
   is not itself a finding; resolve it using repository behavior and evidence.

## BrowserBits review lenses

Apply only the lenses relevant to the change:

- Does the implementation meet the agreed behavior and stay within scope?
- Are app/package dependency directions preserved? Are apps still independently
  buildable and installable?
- Are permissions and host access minimal, justified, and present in the
  generated manifest as expected?
- Does Manifest V3 behavior account for service-worker termination and content
  script isolation?
- For Focus Flow, does the change preserve the nested instructions for storage
  migrations, timer/session accounting, blocking, exception scope, and Firefox
  compatibility?
- For optional cross-extension messaging, can each app operate without the
  other? Are sender identity, message shape/version, `externally_connectable`
  scope, and failure behavior validated?
- Are privacy claims still true? Do resources remain local where required?
- Are meaningful edge cases covered by tests or a clear manual verification
  step? Do not demand tests for trivial or untestable behavior.
- Were unrelated files, versions, release notes, or permissions changed?

## Finding format

Return findings first, ordered by severity. Each finding must include:

```text
[P1] Short failure-focused title — path/to/file.ts:42
Scenario: the input, state, or event that triggers the problem.
Impact: the user-visible failure or security/privacy consequence.
Evidence: the code path or invariant that makes this reproducible.
Confidence: high | medium
```

Use these priorities:

- **P1:** likely data loss, security/privacy exposure, broken core behavior, or
  a release-blocking regression.
- **P2:** significant user-facing defect or important edge-case failure.
- **P3:** smaller bug with a concrete impact and a reasonable fix.

Do not report style preferences, hypothetical future concerns, unsupported
claims, or issues already fixed in the reviewed diff. If no actionable findings
remain, say so and list any verification gaps separately. State which paths and
base revision were reviewed so the review scope is clear.
