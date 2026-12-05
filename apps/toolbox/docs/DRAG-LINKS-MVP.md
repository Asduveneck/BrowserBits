# Drag-to-select links MVP

Status: proposed implementation and UX; no runtime behavior is implemented by this document.

## Product decision

Add **Select links** to the popup as a single launch action. The user draws one
rectangle over the visible page, reviews the captured links in the side panel,
and copies URLs or Markdown. Releasing the mouse collects links; it never opens
tabs or writes the clipboard automatically.

This is a geometric selection mode, separate from selected text and DOM-region
picking. It can ship before those other extraction modes. Existing URL tools and
their popup semantics stay intact. The earlier extraction roadmap in
[UI-DESIGN.md](UI-DESIGN.md) remains a proposal; this document defines the smaller
drag-selector slice.

MVP includes one rectangle per collection, unique HTTP(S) destinations, editable
result selection, and copy. Defer multi-rectangle accumulation, modifier gestures,
right-button dragging, automatic scrolling, whole-page extraction, bookmarks,
opening tabs/windows, export files, context menus, and global shortcuts. No
settings page, registry, new shared package, or dependency is needed.

## User journey

1. Open the Toolbox popup on a web page and choose **Select links**. Supporting
   text: “Drag over links on this page, then review and copy.”
2. Open the side panel directly from that click, pin the initiating tab/window,
   and start the picker. Close the popup only after the picker acknowledges it is
   ready. Show a retryable error if setup fails.
3. In the page, show a crosshair and a small instruction bar: **Drag to select
   links · Esc to cancel**, with an explicit **Cancel** button. The panel says
   “Select links on [source title]” while retaining the previous collection.
4. Primary-button drag draws a translucent rectangle with a crisp border.
   Eligible links inside it receive outline highlights. A badge follows the
   rectangle: **8 links** (unique destinations). Updates run once per animation
   frame. Use a neutral, high-contrast treatment with distinct border/fill;
   selection must remain understandable without color alone.
5. Mouse release snapshots the links and removes the page UI and listeners.
   The panel replaces the old collection only after the new collection is saved.
   It shows **Selected area · 8 links**, source title and URL, and checked rows.
6. Uncheck unwanted links, choose **URLs** or **Markdown**, inspect the exact
   output, and press **Copy 8 links**. Success: “8 links copied.” Failure retains
   everything and offers another copy attempt.

A motion under 4 CSS pixels is a click, not a collection: stay armed and show
“Drag to draw an area.” A rectangle with zero matches ends the picker and shows
“No links in that area” with **Select again**. Escape, Cancel, focus loss,
visibility loss, pointer cancellation, or a 60-second idle timeout cancels the
attempt and preserves previous results. No partial rectangle is committed.

## Panel layout and behavior

Use existing appearance tokens, typography, buttons, and focus styling. Keep the
popup at its current width; add one launcher row, without preview or settings.

```text
Utility                 [ Select links          v ]
Select links
Drag over links, then review and copy.
[ Select area on current tab ]

Selected area                         8 links
Example article
https://example.com/article
[ Select again ]  [ Clear results ]

8 of 8 selected          [ Select all ] [ Deselect all ]
(o) Article title
    https://example.com/one
(o) Another title
    https://example.com/two

Copy format     (•) URLs  ( ) Markdown
Copy preview
https://example.com/one
https://example.com/two
[ Copy 8 links ]
```

Rows use native labeled checkboxes, titles with URL fallback, and wrapping URLs;
render page strings as text, never HTML. Results are static snapshots with an
explicit source, even when the active tab changes. **Select again** targets the
source only if it is still the active tab in this window; otherwise ask the user
to return to it. **Select area on current tab** explicitly starts a replacement
from the current tab. These buttons may require opening the toolbar popup to
renew page access; display that recovery instruction on injection denial.

Keep mounted result state across utility/settings switches. Reopening the panel
restores the latest completed collection with all rows checked; checkbox and
format edits need not survive closing it. Clear results clears the session record
and preview. Disable Clear/restart while saving or copying; cancellation remains
available while picking. Copy is disabled with zero checked rows. No search or
All/Selected tabs are needed for this first slice; add them after real usage
shows the need. Use a scrollable results region without covering its last row.

Keyboard users can launch/cancel with buttons and operate every review/copy
control. Announce ready, cancelled, result count, and copy feedback with status
regions; errors use alerts. The geometric gesture itself requires a pointer;
do not describe it as a full keyboard collection workflow. A later page-list
extraction mode can provide that alternative.

## Exact selection contract

- Main frame, light DOM, current viewport only. Do not descend into iframes or
  shadow roots. Explain this scope beside the launch instruction. Touch and pen
  selection are deferred; accept primary mouse pointers only.
- Block page clicks, native dragging, and text selection with a temporary
  full-viewport interaction overlay. Do not modify anchor styles or existing
  page selection. Isolate overlay styles in a shadow root and ignore its host
  during collection. Capture the active pointer and suppress the completed
  gesture's click before removing the event guards.
- Use client coordinates for both rectangle and anchor `getClientRects()`;
  normalize reverse drags and clip to the viewport. Any positive-area overlap
  with any nonempty anchor fragment includes the anchor. Boundary contact alone
  does not count. Multiple fragments still produce one occurrence.
- Ignore hidden/nonrendered anchors, anchors with no visible fragment, and anchors
  fully outside the viewport. Use computed visibility/display plus clipped
  rectangles, including ancestor clipping where applicable. This is geometry,
  not pixel-level occlusion detection: overlapping sticky content may obscure a
  counted link. Do not promise only visually unobscured links.
- Resolve nonblank `a[href]` against `document.baseURI`. Accept HTTP(S) only;
  skip empty hrefs, downloads marked with `download`, and other schemes.
  Keep query strings and fragments; no tracking cleanup in this MVP.
- Deduplicate by resolved URL string, retaining the first intersecting occurrence
  in DOM order. Do not sort by drag direction, hostname, or screen position.
  Image-only anchors count; use normalized text, then image alt, then URL as label.
  Normalize whitespace and reuse existing Markdown escaping.
- Prevent scrolling while armed (wheel/touch scroll and page-scroll keys, while
  allowing Escape and overlay button keyboard operation). Cancel on actual
  document/nested scrolling, resize, zoom-induced viewport changes, or layout
  mutations rather than allowing stale geometry. Clearly say “Select the visible
  area; scroll before starting.” No automatic scrolling.
- Scan at most 5,000 anchors per attempt in document order. If more exist, show
  “Checking the first 5,000 links only” in page and panel feedback. Keep at most
  1,000 unique links per collection; stop collecting at that cap and report it.
  Truncate serialized labels to 300 characters. Skip URLs longer than 2,048
  characters and report the skip count. The worker rejects any collection whose
  serialized session record exceeds 2 MB before writing it, keeping the previous
  collection. `chrome.storage.session` has a 10 MB quota shared by every window
  record, so per-item caps alone are not enough (5,000 × 8 KB URLs would be about
  40 MB). These bounds limit storage and preview costs; never claim a truncated
  collection is complete.

Cache eligible rectangles at arming. Observe page DOM changes, excluding the
picker's own shadow UI; cancel on content/attribute mutations that could change
links or geometry. Revalidate hrefs and geometry at release before committing.
Continuously animated pages may therefore require retry; surface that limitation
instead of silently returning misleading matches.

**Feasibility spikes (before implementation).** Each is time-boxed throwaway code;
record results here and revise this contract before the build starts:

1. **Mutation policy.** Measure how often cancel-on-mutation fires on GitHub,
   a news site, a search results page, and a React single-page app. If it
   cancels ordinary use, switch to revalidating hrefs and geometry at release
   and cancel only when the released result differs from the highlighted one.
2. **Focus handoff.** Confirm that popup close and side-panel open do not fire
   the page `blur`/`visibilitychange` events that would cancel a just-armed
   picker. Arm focus-loss cancellation only after the first pointer-down if they do.
3. **Injected code sharing.** Check whether CRXJS beta.26 emits a bundled file
   that `chrome.scripting.executeScript({ files })` can load. If it does, the
   injected picker imports the tested geometry module; if not, keep a
   self-contained copy and accept that unit tests cover the duplicate.
4. **Storage budget.** Confirm the worker rejects records over 2 MB and that a
   failed write leaves the previous collection intact.
5. **Firefox parity.** Toolbox also ships for desktop Firefox 140+ from the same
   bundle (an event page instead of a service worker, and the sidebar instead
   of the side panel). Repeat spikes 1–4 in Firefox, and also check:
   - whether `runtime.MessageSender` provides `documentId`. If it does not,
     identify the source document by tab ID, frame ID, URL, and a per-injection
     nonce passed through `executeScript` args;
   - that the popup click can open the sidebar and inject the picker in the
     same gesture (`sidebarAction.open()` must be called first, before any
     `await`);
   - how long the `activeTab` grant lasts in Firefox, which decides whether
     **Select again** from the sidebar works without reopening the popup;
   - the `storage.session` quota, and that the injected file loads from
     `dist-firefox/`.

   Record any difference in the contract; keep browser-specific code in
   `src/platform/`, as `openWorkspace.ts` does.

Also accept only trusted pointer and key events (`event.isTrusted`) so page
scripts cannot drive the picker with synthetic input.

## Implementation boundaries

Extend Toolbox locally, splitting the existing App only where this feature makes
it useful:

| Area                                | Responsibility                                                                      |
| ----------------------------------- | ----------------------------------------------------------------------------------- |
| `src/dom/selectLinks.ts`            | Self-contained injected picker; overlay, geometry, cleanup, terminal result message |
| `src/lib/linkSelection.ts`          | Pure rectangle intersection, deduplication, label normalization, serialization      |
| `src/lib/linkSelection.test.ts`     | Meaningful boundary and output regression tests                                     |
| `src/platform/linkSelection.ts`     | Start/cancel injection, request creation, page-access errors                        |
| `src/background/index.ts`           | Validate picker messages and sender; serialize session updates                      |
| `src/tools/links/LinkWorkspace.tsx` | Source attribution, result checkboxes, preview, copy and feedback                   |

The injected function cannot close over imports. Keep its small DOM intersection
check self-contained; share plain data types, not an abstraction requiring a new
bundle system. If duplication grows, use a production-bundled injected entry
instead, verifying CRXJS output rather than guessing asset paths.

State flow: `idle → starting → picking → saving → ready | empty | error`;
cancellation returns to the previous ready/idle state. Use a UUID request ID per
attempt and a new document identity on navigation. Allow only one picker per
document; starting another tears down the old one idempotently. Keep the live
controller in the extension's isolated world, never in page JavaScript.

Do not hold a long `executeScript` promise open for the user's drag. Injection
installs the picker and immediately acknowledges readiness. Completion/cancel
uses `chrome.runtime.sendMessage`; the worker persists the terminal state and
acknowledges it before the picker drops its result. Remove interactive page UI
immediately on release, even when saving fails. A failed save keeps the prior
collection and reports a retryable error.

Keep one `chrome.storage.session` record per window with current request status,
source tab/window/URL/title, document ID, timestamps, and latest completed
collection. Starting a replacement preserves that collection. Validate runtime
payloads and enforce size/count caps in the worker; derive tab/frame/document
identity from the message sender. Accept only frame 0 and the current request's
source document. Serialize writes per window so stale completions cannot replace
newer requests. Worker globals may coordinate active writes but are never the
only source of completed results.

The panel subscribes to storage changes before reading initial state. Recover
expired pending attempts on reopen; the picker has its own timeout and cleanup.
Tab close/navigation cancels pending work; keep completed snapshots labeled
“Source closed” or “Source changed.” Window close removes its record. Never
inject session storage access into content scripts; only validated messages go
through the worker. No extracted data is sent off-device or saved to local storage.

## Permissions and integration

Add only `scripting`, with an inline manifest rationale for gesture-started picker
injection. Reuse `activeTab`, `storage`, and `sidePanel`. No persistent host access,
`tabs`, clipboard read/write permission, offscreen document, or content-script
manifest entry is required for this scope. Copy uses the existing panel clipboard
adapter on a direct button gesture. `activeTab` is temporary; panel presence alone
does not grant access. Restricted pages must fail with useful feedback.

Chrome documents [gesture-scoped activeTab access](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab),
[isolated-world script injection and its permissions](https://developer.chrome.com/docs/extensions/reference/api/scripting),
and [session storage and its default content-script restriction](https://developer.chrome.com/docs/extensions/reference/api/storage).
Check production behavior on the app's Chrome 127 and desktop Firefox 140
minimums before shipping.

## Delivery and acceptance

1. Implement pure result/geometry rules and temporary picker with deterministic
   cleanup. Verify drag, reverse drag, threshold, click suppression, cancel,
   layout invalidation, and duplicate start on a local fixture page.
2. Add request/session handoff and real panel review/copy together. Verify cold
   panel, already-open panel, worker restart, save failure, rapid repeated starts,
   and late replies after navigation. Then expose the popup launcher.
3. Run root typecheck, lint, format check, and Vitest; build Toolbox and inspect
   generated MV3 manifest and injected assets. No release/version bump is implied.

Unit tests cover positive overlap versus touching edges, reverse coordinates,
multiline fragments, URL resolution/excluded schemes, duplicate order/fragments,
label fallback/Markdown escaping, caps, serialization, deselection, stale request
rejection, and storage failures. DOM fixture checks cover hidden/clipped links,
image-only anchors, mutation cancellation, scrolling, and listener removal.
Do not unit-test Chrome loading or manifest parsing.

Manually load the production build and verify both themes at 320px panel width,
keyboard review, actual clipboard output, no accidental page navigation, no
capture outside picker mode, restricted pages, iframe exclusions, same-document
navigation, tab switching/closure, cancellation from the panel, and a 5,000-link
fixture. Compare highlighted links with final rows. Report browser checks as
unverified until performed; design approval alone does not establish correctness.
