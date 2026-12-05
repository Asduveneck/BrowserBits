# Agent swarm: BrowserBits feature practice

Use this workflow only when the user explicitly invokes the swarm or asks to
practice multi-agent feature development. It is an optional exercise, not the
default way to build features. The lead owns requirements, architecture,
delegation, integration, review decisions, and the final result.

## 1. Orient and size the work

1. Read the root `AGENTS.md`, the nearest nested `AGENTS.md` files for affected
   apps, workspace configuration, and the relevant source code. When working
   through Claude Code, its `CLAUDE.md` adapter points to `AGENTS.md`; treat
   `AGENTS.md` as repository policy and tool-specific files as adapters.
2. Identify affected apps and packages. Each app must remain independently
   buildable and installable. Do not add compile-time app-to-app dependencies.
3. Decide whether this is a useful swarm exercise. Prefer one agent when the
   change is small, sequential, shares files, or has no stable interfaces. Use
   two to four lanes only when each can make progress independently with clear
   ownership. Explain the expected benefit and coordination cost to the user.
4. Route by complexity, risk, and independence:
   - **Lead / architect:** use the strongest available model for ambiguous
     requirements, design tradeoffs, high-risk behavior, and integration.
   - **Builder:** use a faster or lower-cost model for bounded implementation,
     test, documentation, or code-search tasks with explicit acceptance criteria.
   - **Adversarial reviewer:** use a capable model with read-only access for
     independent review of the integrated diff. Use a different model or
     provider when available and practical; independence matters more than
     persona.
5. Model selection is tool- and account-specific. Select a model that is
   actually available in the current Codex or Claude Code session. If the tool
   cannot set a worker model, state the desired tier and proceed with the
   available model; do not imply that a prompt guarantees model routing.

## 2. Agree on the feature brief

Prepare a concise brief before creating lanes. The brief is a planning aid; it
does not require a separate approval round for routine decisions. Pause for
user input only on product choices, permission changes, cross-extension
communication, or other consequential ambiguities:

- Goal and user-visible behavior
- Explicit out-of-scope items
- Affected apps and packages
- Data, permission, manifest, privacy, and browser implications
- Proposed lanes, owner role, owned paths, and deliverable
- Acceptance criteria and how each will be verified
- The proposed branch/worktree layout and cleanup plan

Pause for user input on product choices, permission changes, cross-extension
communication, or other consequential ambiguities. Continue without asking
about routine implementation details. A separate spec file is useful for a
large feature, but do not create `docs/specs/` or tracking files unless the repo
already uses them or the user wants them.

## 3. Isolate lanes and commit work

1. Use one task branch or worktree per implementation lane, based on the
   current feature branch. Prefer the tool's worktree support when available;
   otherwise use Git worktrees. Use the `codex/` branch prefix for Codex-created
   branches unless the user requests another naming convention.
2. Do not commit or push unless the user explicitly authorizes it, in line with
   the root `AGENTS.md`. If authorized, keep lane commits on isolated branches;
   never commit to the user's base or production branch or include unrelated
   working-tree changes. Inspect status and diffs before committing or pushing.
3. Assign each lane exclusive paths. Workers must not edit another lane's
   files, root config, lockfile, or shared interfaces unless explicitly
   assigned. If an interface is wrong, report the issue to the lead and wait
   for the lead to revise the plan.
4. Do not create a contract package just to coordinate agents. Define shared
   interfaces in an existing appropriate package, or document the boundary in
   the feature brief. Add a new shared package only when its API is a meaningful
   app-independent capability with a concrete consumer.
5. Give each worker a bounded brief:

   ```text
   Role and model tier: <builder/researcher/reviewer; requested available tier>
   Goal: <one outcome>
   Owns: <exclusive paths>
   Do not edit: <other paths and files>
   Interface: <types, behavior, or feature brief>
   Acceptance: <observable criteria>
   Verification: <relevant commands; add tests when behavior merits them>
   Report: summary, changed paths, verification, risks, and open questions
   ```

6. Do not spawn workers for work that depends on unfinished decisions or
   requires them to edit the same files. The lead sequences dependent work.

## 4. Handle optional cross-extension communication

Cross-extension messaging is an explicit architectural exception, not a default
pattern. Use it only when the feature brief calls for it and the user has
reviewed the implications.

- Both extensions must still work, build, and install independently when the
  other extension is absent.
- Do not import one app from another. Keep communication optional and make
  unavailable-peer behavior safe and understandable.
- Minimize `externally_connectable` IDs and permissions. Validate the sender and
  every message at the receiving boundary; register service-worker listeners at
  top level.
- Agree on a versioned message shape and compatibility behavior before
  implementation. Use a shared package only if it has a meaningful
  app-independent API; otherwise define and verify the protocol without
  introducing a speculative package.
- Build and inspect each affected app's generated manifest independently.

## 5. Integrate and check in

The lead integrates lanes in dependency order and owns all conflict resolution.
After each integration point, summarize progress to the user with what landed,
what changed, verification status, and the next meaningful decision. Pause for
input only when a new product or architectural choice is needed.

Before declaring the feature complete, follow `.ai/skills/validate-before-done.md`
and all relevant app instructions. Build each affected app and inspect its
generated manifest. Give the user any manual browser checklist that the current
environment cannot perform.

## 6. Review, merge gate, and cleanup

1. Run the adversarial review procedure in `.ai/skills/adversarial-review.md`
   against the integrated diff. Keep review agents read-only.
2. The lead classifies every finding as fixed, accepted, or rejected with a
   short reason. Fix valid findings, rerun affected checks, and report remaining
   risk clearly.
3. Treat the reviewed integrated diff and verification summary as the review
   gate before merging to `main` or another production branch. Do not merge or
   push to a production branch unless explicitly authorized. The user need not
   approve each lane commit when commits have been authorized; review happens at
   the integrated change boundary.
4. Clean up only temporary worktrees created for this swarm, and only when they
   contain no unmerged work. Do not delete branches automatically. Preserve
   anything with unclear ownership or unmerged changes and report it.
5. Summarize the feature, lanes, authorized commits or pushes, review decisions,
   verification, cleanup, and any manual checks. Do not create a NOTES file
   unless the user or repository already uses one for this purpose.
