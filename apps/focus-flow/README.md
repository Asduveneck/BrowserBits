# Focus Flow

A minimal Chrome extension for deep work. Combines a Pomodoro timer with a nested task list so you can track what you're working on without leaving your browser.

## Features

- **Pomodoro timer** — focus sessions with configurable duration (15–45 min + custom), automatic short and long breaks, session dots to track your cycle
- **Healthy breaks** — an optional, minimal full-page break timer with editable screen-free suggestions and quiet, normal, or loud break-end alerts
- **Nested task list** — unlimited depth, inline editing, Tab to indent/outdent, drag-to-reorder, markdown import
- **Cross-panel visibility** — the timer tab shows an expandable preview of your top 3 tasks; the task tab shows a compact mini-timer bar when a session is running
- **Pin a task** — pin any task to a banner in the timer tab so you stay focused on one thing
- **Persistent state** — tasks and timer config survive tab switches, popup closes, and browser restarts via `chrome.storage.local`
- **Pop-out window** — detach into a standalone window via the ⤢ button

## Tech notes

- React 19 + TypeScript
- Vite with a manual multi-entry Rollup config (popup + background service worker built separately)
- No UI libraries — all components and drag-to-reorder are hand-rolled with pointer events
- `chrome.alarms` drives the timer tick in the background service worker; React state never owns the countdown

## Dev setup

This extension lives in the BrowserBits monorepo. From the repo root:

```bash
pnpm install

# Build the extension
pnpm --filter focus-flow build

# Start the dev server (no CRXJS HMR — rebuild manually after changes)
pnpm --filter focus-flow dev
```

Then load the extension in Chrome:

1. Go to `chrome://extensions`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked** and select `apps/focus-flow/dist/`

**After any code change:** run `pnpm --filter focus-flow build` again, then click the
refresh icon on the extension card in `chrome://extensions`.

> If changes to `background.ts` aren't taking effect, try removing and re-adding the
> extension entirely — the service worker can cache aggressively.

## How to use

### Timer

- Click a **mode tab** (Focus / Short / Long) to switch sessions
- Select a **duration chip** to set your focus length, or add a custom one
- Hit **▶** to start, **⏸** to pause, **↺** to reset, **⏭** to skip to the next session
- The ring drains as time passes; session dots fill in as you complete focus blocks
- Enable the **Long break** toggle to automatically take a longer break after N sessions

### Healthy breaks

- Open the detached window and expand **Settings → Healthy breaks** to enable the feature
- Choose whether starting a break opens the full-page break tab automatically
- Show or hide the built-in Water, Stretch, Walk, and Look into the distance suggestions, or add your own
- Choose a quiet, normal, or loud break-end alert
- A completed break queues a fresh focus session but never starts it automatically
- During a break, enabled suggestions replace the pinned-task banner; the pinned task remains selected and returns in Focus mode

Healthy Breaks adds the narrowly scoped `offscreen` permission so the service worker can play
the user-selected loud alert when no Focus Flow window is open.

### Tasks

- Type a task and press **Enter** to add the next one
- Press **Tab** to indent (make a subtask), **Shift+Tab** to outdent
- Drag the **⠿** handle to reorder
- Click **◎** on a task to pin it to the timer tab banner
- Use **⤓** to import a markdown checklist (`- [ ] task`)
- Checking a parent task checks all its children; unchecking a child unchecks its parent

### Delegation and Activity

- Click **↗** (Delegate task) beside a task or in the pinned timer banner. Enter an assignee, or keep **AI**.
- Delegated tasks show a compact live elapsed badge. Click it to check status without changing the timer, start review, complete delegation, or resume ownership.
- **Start review** attributes running Focus time to that task. **Return to** restores your previous task. During breaks, the action explicitly switches to Focus before tracking review.
- **Activity** provides a dated timeline and expandable task totals. **Copy** exports either view as a plain-text Markdown table. Use the pencil and trash controls on completed personal or delegated activity to correct or delete a session, or the top trash control to clear completed history.
- Personal totals include work and review; delegated elapsed time is separate and may overlap. Parent totals include descendants once; the overall personal total counts each session once.
- Closing records snapshots their task paths. Deleting, completing, clearing, or replacing tasks preserves recorded activity. Legacy sessions default to Work; their original labels are preserved.
- Tasks and activity writes pass through the background worker. On restart, personal segments close at the last confirmed tick and the timer pauses. Delegations retain their original start time until explicitly closed.

### Cross-panel

- On the **Timer tab**, click the **☑ Tasks** bar at the bottom to expand a preview of your top 3 unchecked tasks — you can check them off without switching tabs
- On the **Tasks tab**, a colored mini-timer bar appears at the top while a session is running, with a pause button

## Project structure

```
src/
  main.tsx, App.tsx    # Popup entry and shell — owns hooks, renders panels
  App.css              # Popup styles
  background/          # Service worker only — no React or DOM
    index.ts           # Entry: timer, alarms, badge, notifications, message routing
    timer-logic.ts     # Pure timer state transitions
    blocking.ts        # Chrome adapter for website blocking
    blocking-rules.ts  # Compiles blocking policy into DNR rules
    blocking-exception-rules.ts # Scoped DNR rules for list exceptions
    parking.ts         # Parking-capture keyboard command
  pages/               # Extra HTML entry points
    blocked/           # Blocked-site page
    break/             # Full-page break experience
    offscreen.ts       # Offscreen document for audio
  Panel/               # Top-level popup tabs (timer, tasks, activity, parking, settings)
  components/          # Reusable popup components
  hooks/               # React hooks; talk to the worker via chrome.runtime.sendMessage
  lib/                 # Browser-independent logic (activity, blocking, breaks, tasks)
  types/index.ts       # Shared TypeScript types
```

## Website blocking

Requires Chrome 116 or later. Blocked-page actions verify the active extension
document with `runtime.getContexts`, without requesting broad tab access.

Open **Settings → Website blocking** to configure independent soft and hard lists.
Enter one bare hostname (including subdomains) or hostname/path prefix per line;
for example, `example.com` or `example.org/news`. Do not enter schemes, wildcards,
ports, query strings, or IP addresses. Save applies edits immediately. Blocking
starts disabled with empty lists on existing installations.

Each list has its own **Exceptions** field. Enter full hostnames and optional
paths, one per line. For example, block `reddit.com` and add
`reddit.com/r/programming/` to that list’s exceptions. This allows
`/r/programming`, `/r/programming/`, and posts beneath it, but does not allow
`/r/programminghumor`. Path exceptions use slash-delimited boundaries, and Save
adds a trailing slash when omitted. Query strings do not affect matching.
Exceptions include subdomains, and paths remain case-sensitive.

An exception exempts a site only from its own list, including that list’s session
requirement. If the other list also restricts the site, that restriction still
applies. For example, a hard-list exception can leave a soft-list warning in
place. Add an exception to both lists when it should be exempt from both. Existing
saved settings retain their lists and start with empty exception fields.

Each list can allow no automatic access, running breaks, access after its own
local daily time until midnight, or either breaks or that daily time. Queued and
paused breaks do not qualify. Blocking otherwise continues while idle or paused;
clock allowances also apply during focus. A midnight unlock time means all day.
Soft blocking adds friction: it asks you to pause and confirm before continuing
in the current tab for 1–60 minutes (default 5). Hard blocking stops access while
a site is restricted, with no confirmation override or temporary bypass. Both
respect configured allowances and exceptions. An unmet session requirement also
disables soft-block confirmation until enough sessions are completed. Settings
always remain editable.

Each list can additionally require **N completed focus sessions today**. This
prerequisite prevents access to non-exempt sites—including soft bypasses and
break/time allowances—until met. Once met, the ordinary list rules apply; it does not itself
unlock the list. Both lists share the same daily progress, but can set different
thresholds. An unmet prerequisite overrides overlapping entries unless the URL matches an
exception in the list imposing that prerequisite. Otherwise,
more-specific hostname/path patterns win and hard wins equal-specificity ties.

Progress counts only the first natural completion of each focus session. Skips,
breaks, overtime, and repeated five-minute extensions do not count. Pause/resume
preserves the current session; explicitly resetting it begins a fresh session.
Counting continues even when website blocking is disabled. A session spanning
midnight counts on its completion date. Progress resets at local midnight, or
with **Reset today’s session count**. Manual reset leaves timer cycle counts and
activity history intact, and does not let an already-counted session earn credit
again through an extension. Progress begins at zero on feature installation;
past activity is not interpreted as completed sessions.

Soft bypasses survive service-worker suspension but end on expiry, browser
restart, extension update, tab closure, relevant policy/signal changes, or a
session prerequisite becoming unmet. Existing open pages are redirected when
restrictions activate. The blocked page offers Continue when access becomes
available; it does not reopen sites automatically. Only HTTP(S) top-level pages
are covered; subresources are not blocked. Redirect handoff preserves the matched
request path and query; a fragment not present in the network request may be lost.

Chrome alarm delivery, worker recovery, and rule changes are asynchronous, so
blocking transitions are not an exact-second guarantee. Focus Flow retains its
existing timer recovery behavior: worker restart pauses the timer at its saved
state, including a previously running break. Schedule and expiry alarms plus a
one-minute reconciliation alarm keep restrictions current after clock changes.
Enforcement errors appear in Settings and on blocked pages and are retried.

### Blocking permissions

Focus Flow keeps its manifest as `public/manifest.json` with the existing manual
Vite build. Permission rationale is documented here because JSON has no comments:

- `declarativeNetRequestWithHostAccess`: installs and updates navigation redirects
  and tab-scoped temporary allow rules.
- Optional `http://*/*` and `https://*/*`: permit users to choose arbitrary sites,
  but Save requests access only to configured domains, their subdomains, and
  their trailing-DNS-dot equivalents. Requests use separate HTTP and HTTPS
  patterns to match the manifest declarations. Denial leaves previous settings intact.
  Previously granted site access can be revoked in Chrome’s extension settings.
- `storage`: persists settings and daily progress locally, and keeps temporary
  bypasses in session storage.
- `alarms`: wakes the worker for timer ticks, allowance boundaries, grant expiry,
  midnight, and periodic reconciliation.
- Existing `notifications` and `offscreen`: timer notifications and break sounds.

Only the blocked HTML page is web-accessible for Chrome redirects; its bundled
assets remain accessible from the extension’s own origin.
The extension adds no content scripts, `tabs` permission, or blanket granted host
access. Saving a list requires Chrome’s site-access prompt when needed.

### Verification

Run `pnpm --filter focus-flow build` (the root build targets playground), inspect
`apps/focus-flow/dist/manifest.json`, then load that directory as an unpacked
extension. Use disposable example domains to check soft bypass and hard blocks,
running/paused breaks, daily unlocks, and session prerequisites. Verify existing
tabs reblock after bypass expiry and progress reset. Confirm extension reload
clears bypasses while retaining settings and daily progress. Restore test settings
to disabled/empty afterward. Logic and adapter tests use minimal Chrome mocks;
they do not substitute for these browser checks.
