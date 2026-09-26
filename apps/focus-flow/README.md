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
  background.ts        # Service worker — timer logic, alarms, badge, notifications
  types/index.ts       # Shared TypeScript types
  hooks/
    useTimer.ts        # Communicates with background via chrome.runtime.sendMessage
    useHealthyBreaks.ts # Loads and updates healthy-break preferences
    useTasks.ts        # Task CRUD, persisted to chrome.storage.local
    usePinnedTask.ts   # Pinned task state, synced via chrome.storage.onChanged
  components/
    TimerPanel.tsx     # Ring, controls, duration chips, session dots, long break config
    HealthyBreakSettings.tsx # Suggestions and break-end alerts
  BreakPage.tsx        # Minimal full-page break experience
    TaskPanel.tsx      # Task list, editing, indent, drag-to-reorder, import
  App.tsx              # Shell — owns hooks, renders both panels + cross-panel UI
  App.css              # All styles
```
