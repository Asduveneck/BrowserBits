# Focus Flow

Focus Flow is a browser workspace for getting back to focused work. Choose a task,
work in customizable sessions, set distractions aside, and take breaks when you
need them. Tasks, the timer, website blocking, and time tracking work together
to support a routine that fits you.

Use Focus Flow in the browser popup or detach it into its own window. It is built
for Chrome 116+ and Firefox 153+.

## Install

[Install Focus Flow for Firefox (under review)](https://addons.mozilla.org/en-US/firefox/addon/browserbits-focus-flow/).
The Chrome Web Store listing is not available yet. To try a local build, follow
[Development and manual installation](#development-and-manual-installation).

[Explore features](#features) · [Privacy](#privacy) · [Browser support](#browser-support)

## Features

### Choose what to work on

Give your attention a clear place to go. Organize work into nested tasks, choose
what to tackle next, and keep your current priority beside the timer.

Edit tasks inline, check them off, reorder them, or import a Markdown checklist.
Pin a task to keep it in view while you work.

<img src="docs/media/task_management.webp" alt="Organize nested tasks and pin a task to the timer" width="420">

### Stay with it

Work in sessions sized to your routine. Choose a preset or custom focus duration,
then move between focus sessions and short or long breaks. Session dots show your
progress through the cycle; the next focus session waits for you to start it.

<table>
  <tr>
    <td><img src="docs/media/time.webp" alt="Choose a focus duration and view the running timer" width="100%"></td>
    <td><img src="docs/media/tasks_with_timer.webp" alt="View and cycle through tasks while the focus timer runs" width="100%"></td>
  </tr>
</table>

Cycle through tasks without leaving the timer view. Enable a long break after a
chosen number of focus sessions, or minimize timer settings while a focus session
runs.

### Set distractions aside

When another thought or urge comes up, capture it and return to your work. The
Parking lot keeps these items separate from your task list until you are ready
to act on them.

<img src="docs/media/parking_popup.webp" alt="Capture a distraction in the parking window while browsing" width="800">

Capture items in the Parking tab or use the optional keyboard shortcut to open a
small capture window. Edit, delete, or promote parked items to your task list
when you are ready. It gives a distracting thought somewhere safe to go without
making it your next task right away.

<img src="docs/media/promotion.webp" alt="Promote a parked distraction to the task list" width="420">

### Get help returning to focus

If certain sites pull you away, configure optional website rules to add friction
or block access during focus. Shape the rules around your routine with exceptions
and temporary access allowances.

<img src="docs/media/website_blocking.webp" alt="Configure website blocking and see a distracting site blocked" width="800">

<details>
<summary>How blocking rules and access work</summary>

Choose soft rules that let you pause and confirm before continuing, or hard rules
that block access while a site is restricted. Add site or path exceptions, allow
access during running breaks or after a daily unlock time, or require completed
focus sessions first. Blocking is optional; site access is requested for
configured domains.

See [Website blocking](#website-blocking) for setup, exceptions, and access rules.
</details>

### Rest and reset

Breaks give you room to step away before returning to work. Enable an optional
full-page break timer, choose which suggestions to see, and set a quiet, normal,
or loud end-of-break alert. Your next focus session waits for you to start it.

<img src="docs/media/healthy_break.webp" alt="Take a healthy break with a full-page timer and break suggestions" width="800">

### Reflect on where your time went

Activity tracking gives you a rough view of time spent by day and task. Review
your work history, including personal work, review, and tasks delegated to someone
else or an AI. Delegated time stays separate from your personal totals.

<img src="docs/media/activities.webp" alt="Review the activity timeline and time spent on tasks" width="420">

Activity shows a dated timeline and task totals, with Markdown export and controls
to correct completed records. Personal totals include work and review; delegated
time is tracked separately and may overlap. Use the timeline and task summaries
to get a rough picture of where your work time went.

### Make the routine yours

Choose a light or dark theme, configure timer, task, and parking behavior, and
open Focus Flow in a detached window. Tasks, activity, and settings stay in local
extension storage.

<img src="docs/media/settings.png" alt="Customize Focus Flow settings and appearance" width="420">

You can also back up and restore your data. Download a portable JSON backup of
your tasks, activity, timer, blocking, and other settings, then restore it later
or in another browser. Focus Flow validates a backup before replacing data, and
restoring pauses the timer. Backups contain personal data, so store them
privately. See [Backup and restore](#backup-and-restore) for details.

<img src="docs/media/backup_restore.webp" alt="Download a Focus Flow backup, preview it, and restore it" width="800">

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

Healthy Breaks adds the narrowly scoped `offscreen` permission in Chrome so the service worker
can play the user-selected loud alert when no Focus Flow window is open. Firefox plays it from its
background page and does not request `offscreen`.

### Tasks

- Type a task and press **Enter** to add the next one
- Press **Alt+Shift+Right** to indent (make a subtask), **Alt+Shift+Left** to outdent (**Option+Shift** on Mac). **Tab/Shift+Tab** navigate controls, including the reorder handle.
- Drag the **⠿** handle, or focus it and press **Up/Down**, to reorder a task and its subtasks among siblings. Use indent/outdent to change nesting.
- Use the task trash button to delete a task immediately. If it has subtasks, confirmation is required before deleting the whole subtree. Recorded activity is kept; ongoing activity for deleted tasks is saved and ended. Backspace on an empty row also removes it (with confirmation if it has subtasks).
- Click **◎** on a task to pin it to the timer tab banner
- Use **⤓** to import a markdown checklist (`- [ ] task`)
- Checking a parent task checks all its children; unchecking a child unchecks its parent

### Delegation and Activity

- Click **↗** (Delegate task) beside a task or in the pinned timer banner. Enter an assignee, or keep **AI**.
- Delegated tasks show a compact live elapsed badge. Click it to check status without changing the timer, start review, complete delegation, or resume ownership.
- **Start review** attributes running Focus time to that task. **Return to** restores your previous task. During breaks, the action explicitly switches to Focus before tracking review.
- **Activity** provides a dated timeline and expandable task totals. **Copy timeline** and **Copy task summary** export plain-text Markdown tables regardless of the selected view or collapsed groups. Use the pencil and trash controls on completed personal or delegated activity to correct or delete a session, or **Clear all activity** at the far right to clear all completed history after confirmation. This clears activity totals across both views while keeping tasks and ongoing intervals; those intervals appear with their full duration when they end. Task completion and daily session/blocking progress are unchanged.
- Personal totals include work and review; delegated elapsed time is separate and may overlap. Parent totals include descendants once; the overall personal total counts each session once.
- Closing records snapshots their task paths. Deleting, completing, clearing, or replacing tasks preserves recorded activity. Legacy sessions default to Work; their original labels are preserved.
- Tasks and activity writes pass through the background worker. If the worker restarts within two minutes of its last tick, the timer and the open segment resume. After a longer gap (for example, the browser was closed), personal segments close at the last confirmed tick and the timer pauses. Delegations retain their original start time until explicitly closed.

### Parking lot

- Open the **🅿 Parking** tab, type a distraction, and press **Enter** to park it for later
- Use **✎** to edit an item (**Esc** cancels), **↓** to move it to the bottom of your task list, or **🗑** to delete it
- To capture without opening the popup, turn on **Settings → Tasks and parking → Parking capture shortcut**. The shortcut (suggested Ctrl/⌘+Shift+Y) opens a small capture window that closes after you save. Use **Configure keyboard shortcut** to change it

### Appearance

- **Settings → Appearance → Theme** follows your OS by default, or can be set to Light or Dark
- **Minimize timer settings while in Focus** hides the duration picker and task list while a focus session runs

### Cross-panel

- On the **Timer tab**, click the **☑ Tasks** bar at the bottom to expand a preview of your top 3 unchecked tasks — you can check them off without switching tabs
- On the **Tasks tab**, a colored mini-timer bar appears at the top while a session is running, with a pause button

## Website blocking

Requires Chrome 116+ or Firefox 153+. Blocked-page actions verify the active
extension document with `runtime.getContexts` and the sender's `documentId`,
without requesting broad tab access; Firefox added both in version 153.

Open **Settings → Website blocking** to configure independent soft and hard lists.
Enter one bare hostname (including subdomains) or hostname/path prefix per line;
for example, `example.com` or `example.org/news`. Do not enter schemes, wildcards,
ports, query strings, or IP addresses. Press Enter to add or finish editing an
entry. Each list shows an unsaved-changes notice and **Save changes** button when
edited; saving applies only that list's sites, exceptions, and access rules,
preserving pending edits in the other list. **Changes saved** confirms success.
The main enable/disable checkbox saves immediately. Soft bypass duration saves
when you leave the field, provided it is a whole number from 1–60. Invalid values
and save failures appear beside the relevant setting. Blocking starts disabled
with empty lists on existing installations.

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

Alarm delivery, worker recovery, and rule changes are asynchronous, so
blocking transitions are not an exact-second guarantee. A worker restart within
two minutes of the last tick resumes the timer; after a longer gap the timer
pauses at its saved state, including a previously running break. Schedule and expiry alarms plus a
one-minute reconciliation alarm keep restrictions current after clock changes.
Enforcement errors appear in Settings and on blocked pages and are retried.

### Blocking permissions

Focus Flow keeps its manifest as `public/manifest.json` with the existing manual
Vite build. Permission rationale is documented here because JSON has no comments:

- `declarativeNetRequestWithHostAccess`: installs and updates navigation redirects
  and tab-scoped temporary allow rules.
- Optional `http://*/*` and `https://*/*`: permit users to choose arbitrary sites,
  but enabling blocking or saving a list requests access only to configured domains, their subdomains, and
  their trailing-DNS-dot equivalents. Requests use separate HTTP and HTTPS
  patterns to match the manifest declarations. Denial leaves previous settings intact.
  Previously granted site access can be revoked in Chrome’s extension settings,
  or in Firefox from the add-on's **Permissions** tab in `about:addons`.
- `storage`: persists settings and daily progress locally, and keeps temporary
  bypasses in session storage.
- `alarms`: wakes the worker for timer ticks, allowance boundaries, grant expiry,
  midnight, and periodic reconciliation.
- Existing `notifications`: timer and break-end notifications.
- `offscreen` (Chrome only): plays the loud break-end alert from a hidden
  document, because Chrome's service worker cannot play audio. Firefox's manifest
  omits it.

Only the blocked HTML page is web-accessible, because both browsers let a page
follow a redirect into an extension only to web-accessible resources; its bundled
assets remain accessible from the extension’s own origin. A consequence is that
sites can detect the extension by probing that page.
The extension adds no content scripts, `tabs` permission, or blanket granted host
access. Saving a list shows the browser's site-access prompt when needed.

### Verification

Run `pnpm --filter focus-flow build` (the root build targets playground), inspect
`apps/focus-flow/dist/manifest.json`, then load that directory as an unpacked
extension. Use disposable example domains to check soft bypass and hard blocks,
running/paused breaks, daily unlocks, and session prerequisites. Verify existing
tabs reblock after bypass expiry and progress reset. Confirm extension reload
clears bypasses while retaining settings and daily progress. Restore test settings
to disabled/empty afterward. Repeat in Firefox with `dist-firefox/`, and also
check the loud break-end alert and **Configure keyboard shortcut**. Logic and
adapter tests use minimal Chrome mocks; they do not substitute for these
browser checks.

## Privacy

Focus Flow does not collect, transmit, or sell any data. It makes no network
requests of its own and contains no analytics or remote code. Tasks, timer state,
activity history, and settings stay in the browser's extension storage on your
device (`storage.local`); temporary blocking bypasses use `storage.session` and
end with the browser session. Site access is requested only for domains you add
to a blocking list, and is used only to redirect those pages to the blocked page.
Uninstalling the extension deletes its stored data.

## Browser support

Focus Flow targets **Chrome 116+** and **Firefox 153+**. Chrome uses a background
service worker; Firefox uses an event page. Firefox does not need the Chrome-only
`offscreen` permission for audio.

The suggested parking capture shortcut may conflict with browser shortcuts; it
can be reassigned. Temporary Firefox installations are removed on browser restart.
See [Firefox build details](#firefox-build-details) for packaging and shortcut setup.

## Development and manual installation

This extension lives in the BrowserBits monorepo. From the repo root:

```bash
pnpm install

# Build the extension: dist/ for Chrome, dist-firefox/ for Firefox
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

> If changes to `src/background/` aren't taking effect, try removing and re-adding the
> extension entirely — the service worker can cache aggressively.

To try the build in Firefox:

1. Go to `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on…** and select `apps/focus-flow/dist-firefox/manifest.json`
3. After a rebuild, click **Reload** on the add-on card

Temporary add-ons are removed when Firefox restarts. Grant site access for website
blocking by enabling it or saving a list in **Settings → Website blocking**, or from the add-on's
**Permissions** tab in `about:addons`.

## Tech notes

- React 19 + TypeScript
- Vite with a manual multi-entry Rollup config (popup + background service worker built separately)
- Bundled DM Mono and Syne fonts use the SIL Open Font License 1.1; their license notices are included in both browser builds under `licenses/`
- No UI libraries — all components and drag-to-reorder are hand-rolled with pointer events
- The background worker owns the countdown, anchored to the wall clock. A one-second interval pushes display ticks while the worker is alive, and a 30-second `chrome.alarms` heartbeat (Chrome's minimum for packed extensions; Firefox has no minimum) wakes it if the browser stops it. React state never owns the countdown
- One codebase serves both browsers. Chrome runs `background.js` as a service worker; Firefox runs it as an event page. Only the manifest differs (see [Firefox build details](#firefox-build-details)); the code feature-detects the two remaining gaps (no `offscreen` API, no notification `silent` option)

## Project structure

```
src/
  main.tsx, App.tsx    # Popup entry and shell — owns hooks, renders panels
  App.css              # Popup styles
  background/          # Background worker only — no React or DOM
    index.ts           # Entry: event queue and browser event wiring
    messages.ts        # Routes page messages to the worker modules
    state.ts           # Shared timer/progress state and the blocking controller
    timer.ts           # Wall-clock countdown, session end, badge, heartbeat
    timer-logic.ts     # Pure timer state transitions
    activity.ts        # Work segments, delegation, review, and task changes
    alerts.ts          # Notifications, break sound, healthy-break settings and tab
    window.ts          # Detached pop-out window
    blocking.ts        # Browser adapter for website blocking
    blocking-rules.ts  # Compiles blocking policy into DNR rules
    blocking-exception-rules.ts # Scoped DNR rules for list exceptions
    parking.ts         # Parking lot actions and capture keyboard command
  pages/               # Extra HTML entry points
    blocked/           # Blocked-site page
    break/             # Full-page break experience
    offscreen.ts       # Offscreen document for audio (Chrome only)
  Panel/               # Top-level popup tabs (timer, tasks, activity, parking, settings)
  components/          # Reusable popup components
  hooks/               # React hooks; talk to the worker via chrome.runtime.sendMessage
  lib/                 # Browser-independent logic (activity, blocking, breaks, tasks)
  types/index.ts       # Shared TypeScript types
  types/browser.d.ts   # API declarations missing from @types/chrome
scripts/
  firefox-dist.mjs     # Postbuild: dist/ → dist-firefox/ with the Firefox manifest
```

## Firefox build details

The build writes `dist-firefox/` by copying `dist/` without the offscreen page and
deriving its manifest from `public/manifest.json` in `scripts/firefox-dist.mjs`:

- `background.scripts` replaces `background.service_worker` (Firefox does not
  support extension service workers)
- `offscreen` is removed from `permissions`, and `minimum_chrome_version` is dropped
- `browser_specific_settings.gecko` adds the add-on ID `focus-flow@browserbits`,
  `strict_min_version` 153.0, and `data_collection_permissions` of `none`

The suggested parking shortcut (Ctrl/⌘+Shift+Y) may conflict with Firefox's
Downloads shortcut. If it is not assigned, set one under **about:addons → ⚙ →
Manage Extension Shortcuts**, which **Configure keyboard shortcut** opens.

Release steps for the Chrome Web Store and addons.mozilla.org are in
[RELEASING.md](RELEASING.md).

### Backup and restore

In Settings → Backup and restore, download a complete JSON backup of tasks,
parking items, personal and delegated activity, pins, timer preferences, blocking
settings and daily progress, healthy breaks, and appearance preferences. An open
personal activity interval is saved through the time of export. The timer can
continue after downloading; restoring always pauses it. Open delegations retain
their original start times.

Choose a backup to validate it and preview its date and record counts, then use
**Replace data and restore** to replace current data. Download a backup of current
data first if you want to keep it. A backup is rejected if it is not a JSON object
in Focus Flow's supported format and version, has a mismatched storage schema,
has an invalid export date, omits required data, or contains malformed values or
relationships (such as duplicate record IDs, invalid task nesting, a pin to a
missing task, or an end time before a start time). Validation completes before
the replacement write; a storage write failure also prevents the app from
reloading its in-memory state. Backups contain personal data; store them privately.
Site access permissions and browser keyboard shortcuts are browser-managed and
cannot be transferred; grant site access again in Website blocking if needed.
Temporary site bypass grants and live timer anchors are never restored.
Backup and restore opens in its own window in both browsers so the file selection
and preview remain available after the file chooser closes.
For a populated walkthrough, try the [synthetic demo backup](docs/demo-backup.json)
in a separate browser profile. Restoring it replaces that profile's current
Focus Flow data.
