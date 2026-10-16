# Focus Flow — Agent Instructions

These instructions apply to all work under `apps/focus-flow/`. Follow them in
addition to the repository-wide instructions in the root `AGENTS.md`.

## Activity persistence

Focus Flow routes task-list mutations through background messages so personal and
delegated intervals are preserved before completion, deletion, or replacement.
Keep delegation state and `pinnedTaskId` worker-owned: pages change the pin
with a `SET_PIN` message, never by writing storage. The timer is anchored to the wall
clock, not counted in alarm ticks: Chrome limits packed extensions to 30-second
alarms. A worker restart within two minutes of the last tick resumes the timer
and open segment; after a longer gap, personal segments close at the persisted
last-confirmed tick. Open delegations intentionally survive restarts. Calculation
and Markdown export helpers live in `src/lib/activity.ts` and must remain
browser-independent. Do not include delegated elapsed time in personal totals.

`schemaVersion` in local storage records the stored data's shape, independently
of the manifest version. Only the worker writes it, in `migrateStorage()`
(`src/background/storage-version.ts`), which runs before any loader. When a
change alters a stored shape, bump `STORAGE_VERSION` and migrate there. Never
lower a version written by a newer build. Keep the loaders' shape checks.

## Website blocking

Keep Chrome enforcement in `src/background/blocking.ts`; keep
`@browserbits/blocker-core` browser-independent. Route timer transitions, blocker
messages, alarms, and permission/tab events through the background event queue.
The worker owns blocking settings, grants, and the dedicated daily completion
counter. Persist that counter and its per-session counted marker alongside the
timer state; never derive it from `sessionsCompleted` or activity history. Manual
and daily progress resets preserve the counted marker. Only a new or reset focus
session clears it; repeated five-minute extensions must not earn sessions.

Unmet list session prerequisites override overlapping rules and soft grants.
Reconcile and persist revocations before updating Chrome rules, remove stale
session allows before applying dynamic restrictions, and sweep open tabs
afterward. Grants use session storage; settings and progress use local storage.
Do not infer permissions or bypass authorization from blocked-page URL parameters:
validate the sender, current tab, destination, and current worker policy.

Focus Flow uses a static JSON manifest and manual Vite build, unlike Playground's
CRXJS manifest. Keep permission justifications in the README because JSON cannot
contain inline comments. Request optional host access only for configured domains.

Focus Flow exceptions are list-local hostname/path subtrees: a path exception
covers the path itself and slash-delimited descendants, never sibling names. Keep
the core's existing global prefix-exception contract unchanged. The app filters
exempted lists for evaluation and grants, and compiles matching scoped DNR rules
in `src/background/blocking-exception-rules.ts`. An exception exempts only its own
list's session gate; it must not suppress another list's restrictions. Maintain
parity between evaluation, tab sweeps, grant creation, and compiled browser rules.

## Firefox

Focus Flow ships to Chrome 116+ and Firefox 153+ from one bundle. The build
writes `dist/` for Chrome and `dist-firefox/` via `scripts/firefox-dist.mjs`,
which derives the Firefox manifest from `public/manifest.json`. Keep browser
differences in that script or as feature checks at the call site (for example,
`chrome.offscreen` is absent in Firefox); do not add a cross-browser wrapper.
Firefox 153 is the floor because blocked-page sender validation needs
`MessageSender.documentId` and `getContexts({ documentIds })`; do not weaken that
check to support older versions. Firefox rejects unknown options in API calls,
so check its schema before passing Chrome-only fields. Pages must not load
remote resources: fonts are bundled, and the privacy statement in the README says
no data leaves the device.
