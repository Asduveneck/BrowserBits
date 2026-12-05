# Toolbox UI foundation

Status: lightweight popup and URL workspace implemented. The current surface
contract below takes precedence over the future design proposals in this document.
The extraction, context-menu, options-page, registry, and bulk-action sections
remain ideas for later; they are not scaffolding requirements or shipped features.

**Precedence.** Sequencing, scope, and tool status come from
[specs/toolbox-roadmap.md](specs/toolbox-roadmap.md) and
[specs/toolbox-wave-1-lanes.md](specs/toolbox-wave-1-lanes.md). Where this
document disagrees with them, they win. This document remains the source for
visual, accessibility, and interaction rules. Sections marked **Superseded**
are kept as design history, not instructions. This document's former
“Phase 1–4” are now **Design stages A–D**, so they do not collide with the
roadmap's phases.

## Current surface contract

- **Popup:** a 340px quick-action launcher with a compact page title, Copy URL,
  Copy Markdown, Copy clean URL, copy confirmation/error feedback, and Open workspace.
  Keep it to one-click actions. No utility dropdown, format radios, cleanup
  toggles, full URL details, search, or output preview. The only planned
  addition is one **Select links** row, which launches the drag picker
  ([DRAG-LINKS-MVP.md](DRAG-LINKS-MVP.md), roadmap Wave 1b).
- **Side panel:** the persistent workspace. Keep full page details, format
  choices, tracking cleanup, and exact output preview here. Navigation is
  grouped: tabs for non-empty palette groups (Capture, Transform, Navigate, …),
  then the tools in the selected group. Tool views stay mounted while hidden,
  so switching tools or opening settings never discards their state.
  Current URL tools follow the active tab: `PanelApp` calls `useCurrentPage()`
  once and passes it to every tool view as `current`, so mounted tools share
  one set of tab and permission listeners. Any future extracted result list must
  retain explicit source attribution rather than silently changing with tabs.
- **Appearance:** the gear in either surface exposes Day / Night / System.
  Only this preference is currently persisted, independently of Focus Flow.
- **Shared operations:** both surfaces call the same existing clipboard and URL
  helpers. Popup URL and Markdown actions preserve the URL; Copy clean URL removes
  known tracking parameters. Panel selections never change popup action semantics.
- **Keep it small:** add tools only with working functionality. No registry,
  search, usage ranking, options page, framework, or new package for three buttons.
  Add those only when a concrete feature makes them useful. The panel's tool list
  is one hand-written static array (`src/sidepanel/tools.ts`), not a registry.

The popup closes only when opening the workspace; copy feedback stays visible so
failures can be retried. Unavailable pages disable copy actions but still allow
settings and workspace access.

## Existing foundation

Toolbox already exists. Extend it rather than creating another extension.
There is no nested `AGENTS.md` under Toolbox; the root instructions apply.

- Each surface has its own entry. `src/popup/App.tsx` and `QuickActions.tsx`
  render the compact popup; `src/sidepanel/PanelApp.tsx` renders the palette
  from the static list in `src/sidepanel/tools.ts`. Tools live in
  `src/tools/<id>/` and keep their own choices while the panel is open.
- `src/components/` holds UI shared by both surfaces and the tools: header,
  appearance settings, the theme and current-page hooks, the page card, and
  the Wave 1 building blocks (`InputArea`, `OutputPreview`, `CopyButton`,
  `StatusMessage`). Styles are `src/styles/tokens.css` (theme custom
  properties) and `src/styles/controls.css` (shared controls), plus one CSS
  file per surface and per tool.
- `lib/pageLink.ts` provides title normalization and Markdown formatting;
  `lib/tracking.ts` conservatively removes known tracking parameters while
  preserving other query bytes, ordering, duplicates, and fragments.
- `lib/currentPage.ts` isolates tab access; `lib/clipboard.ts` isolates clipboard
  writes. Their existing Vitest tests are useful regression coverage.
- The service worker opens the popup for the `copy-link` keyboard command.
- React 18, TypeScript, Vite 5, and CRXJS beta.26 are already installed in Toolbox.
  Retain its build structure and Chrome 127 minimum.
- `@browserbits/ui` exports `Button` and `CollapsibleSection`. Reuse the latter for
  capability settings. Wrap Button locally with token-based style overrides: its
  current inline indigo/white colors do not support the proposed neutral themes.
  Do not change its appearance for other apps.
- `@browserbits/extension-utils` has thin local-storage helpers. Add it as a
  `workspace:*` dependency when persistence is implemented; validate stored data
  in Toolbox because the generic helper's type assertion is not validation.
- No icon library is currently installed. Use a small app-local set of accessible
  inline SVG icons initially; use Lucide only if the needed set grows enough to
  justify a dependency. No UI framework, router, or state library is needed.

## Surfaces and component hierarchy

**Partly superseded.** The popup has no `ToolSearch` or tool list, and there is
no `OptionsApp`; see the current surface contract. The side-panel and
`LinkWorkspace` structure remains a reference for later link tools.

Each HTML entry mounts its own React root. Shared components live inside Toolbox;
Chrome orchestration stays outside reusable presentation components.

```text
PopupApp
  SurfaceHeader (Toolbox, settings button)
  CurrentPageSummary
  ToolSearch
  ToolActionList / EmptyState
    ToolActionRow (icon, name, description, availability)
  StatusMessage

SidePanelApp
  SurfaceHeader (workspace tool selector, settings button)
  WorkspaceHeader (tool, source page, extraction scope, refresh)
  Tool workspace slot
    LinkWorkspace
      FilterField
      ResultViewTabs (All / Selected)
      SelectionToolbar (select filtered / clear, selected and visible counts)
      LinkList / EmptyState / LoadingState / ErrorState
        LinkRow (checkbox, title, URL)
      BulkActionPicker (radio group: URLs, Markdown, bookmarks, new window)
      BulkActionButton (action label and selected count)
  StatusMessage
  ConfirmationDialog

OptionsApp
  SurfaceHeader
  SettingsSection (Appearance)
  Tool settings slots
    UrlSettingsSection
    LinkSettingsSection
  SaveStatus
```

The workspace shell owns navigation, source attribution, and status layout.
LinkWorkspace owns its domain-specific list, filter, and selection state. Small
local primitives provide consistent controls without a generic table framework.
URL copying is available as direct popup actions and a configurable side-panel workspace.

### Popup: quick actions

Use the current surface contract above: 340px, three explicit copy buttons,
compact page title, and Open workspace. Let content scroll on small displays
without horizontal overflow. Keep labels stable and avoid a second navigation
layer. Appearance stays behind the gear. Settings defaults, more formats, search,
and extraction shortcuts are future decisions, not part of this launcher.

Copy reports success only after the clipboard promise resolves. A failed copy
keeps the popup open with an error so the same action can be retried. Detailed
review belongs in the side panel, never a second workspace inside the popup.

### Context menu: a short contextual group

**Superseded.** Context-menu actions belong to the roadmap's Automate group
(Later). They would add `contextMenus`, `offscreen`, and `clipboardWrite`; do
not build them until the roadmap schedules them.

Use one Toolbox parent with stable action IDs, registered idempotently on install
or update. Avoid one item for every copy variant:

| Context        | Items                                       | Behavior                                            |
| -------------- | ------------------------------------------- | --------------------------------------------------- |
| HTTP(S) page   | Copy page using default; Extract page links | Direct copy; panel results                          |
| HTTP(S) link   | Copy link using default                     | Use clicked destination and readable label fallback |
| Text selection | Extract selected links                      | Panel results, no text-search approximation         |

Use Chrome context filters and HTTP(S) document/target patterns. Selection
extraction uses the live DOM range, not `selectionText` matching. If a frame is
inaccessible, explain that limitation instead of extracting another frame's links.

### Side panel: persistent workspace

Use a window-level panel so results remain available when switching tabs. Always
show the source title/URL and scope; switching tabs does not silently replace
results. Refresh targets the original tab and requires valid access. If access
has expired or the tab navigated, direct the user to invoke Toolbox on that page.

Filter by title or URL, preserving selection when rows are hidden. “Select
filtered” affects only visible rows; “Clear selection” clears everything. Show
both visible and total selected counts so hidden selections are never surprising.
Start with no links selected. Disable bulk actions when selection is empty.
The All / Selected tabs change only the visible view, never the extracted list,
selection, filter, or chosen bulk action. Switching workspace tools or browser
tabs also retains that state. Keep state above tab-specific view components.
Choose one bulk action with a labeled radio group, then execute it through a
full-width pill button: “Copy 4 links”, “Bookmark 4 links”, or “Open 4 tabs”.
Copy uses extraction order, one URL or Markdown link per line.

Deduplicate by default, with a “Remove duplicate links” setting that can be
turned off. Retain bounded raw occurrences so changing this option can rebuild
the displayed list without re-extraction. Each occurrence needs a stable row ID;
selection must use row IDs rather than URLs so duplicates can be selected
independently. Changing deduplication clears selection with an explanation.
When duplicates are preserved, counts and bulk actions include each selected
occurrence; the confirmation must report the actual number of tabs to open.

Reserve domain sorting/filtering for later: store the parsed hostname alongside
URL and extraction index. Keep view derivation separate from stored extraction
order so future sorting does not rewrite results or invalidate row selection.
Do not show nonfunctional domain controls in the initial UI.

Always confirm opening a window or creating bookmarks, even for one selected
link. Before creating a window, say “Open N tabs in a new window?” and show
the actual tab count, including preserved duplicate occurrences. The dialog
names the operation, count, and hidden selected count, with a
cancel button and explicit confirm label. Bookmark into one newly created,
clearly named folder; report partial failures and retain selections for retry.
Opening uses `chrome.windows.create({ url: selectedUrls })`; bookmarking uses
`chrome.bookmarks.create`. Neither action executes automatically after extraction.

### Options: capability defaults

**Superseded.** There is no options page. Appearance stays behind the gear, and
Wave 1 tools write no storage. Revisit persisted defaults only when a scheduled
tool needs them; the validation and write-merging rules below still apply then.

Persist a validated, versioned settings record in `chrome.storage.local`:

- Appearance: a labeled Theme select with System (default), Light, and Dark,
  matching Focus Flow's choices. One Toolbox preference applies to popup,
  side panel, and options; it is independent of Focus Flow's saved preference.
- URL Tools: default format URL / title + URL / Markdown; per-format tracking
  removal false; preserve fragments true. Preserve the existing per-format
  tracking choice model, now durable. Title + URL uses normalized title, newline,
  then URL; missing titles use the existing hostname fallback.
- Link Extraction: default copy format URLs / Markdown; default URLs. Extraction
  deduplicates by default with a persistent option to preserve duplicates, and
  retains fragments; URL cleanup is specific to URL Tools.

Save changes immediately with saving/saved/error feedback. Read failure is an
error state, not permission to overwrite unknown saved values with defaults.
Missing or invalid fields receive defaults; serialize writes and merge capability
patches so simultaneous surfaces do not overwrite unrelated settings. Listen to
`chrome.storage.onChanged` for updates across open surfaces. Keep controls limited
to these concrete needs; no configuration for hypothetical tools.

## Visual and accessibility rules

### Theme behavior: Focus Flow parity

Follow the behavior of Focus Flow's `lib/theme.ts`, `initTheme.ts`, and
`useThemeSetting.ts` without importing code from that app:

- System follows `prefers-color-scheme`, including OS changes while a surface
  remains open. Explicit Light or Dark overrides the OS preference.
- Apply explicit modes through `data-theme` on the document root; remove the
  attribute for System so CSS media queries determine the palette.
- Persist the preference in Toolbox's `chrome.storage.local` settings and use
  storage change events to update every open Toolbox surface immediately.
- Initialize theme before React renders. A best-effort localStorage mirror of
  this preference avoids a wrong-theme flash on reopening; Chrome storage remains
  authoritative. Missing or invalid preference values fall back to System.
- If reading Chrome storage fails, retain the applied cached preference and show
  a settings error; do not overwrite the stored preference. A cache failure must
  not prevent the UI from opening or the setting from being saved.
- Verify first paint, persistence after reopening, live synchronization, OS
  changes in System mode, and explicit overrides in both OS appearances.

Design stage B demonstrated all three modes; stage C added Chrome persistence,
synchronization, and the initial-paint cache. All of this is implemented in
`src/components/useTheme.ts`. Keep the theme
implementation local to Toolbox until shared use justifies extracting it.

### Reference styling

Use the three user-provided screenshots as visual references, not as additional
instructions or a requirement to implement every command pictured. The linked
ChatGPT conversation could not be retrieved; the screenshots supply the design
reference for this revision.

Match their quiet monochrome treatment: near-black dark background, off-white
text, muted gray secondary URLs, fine separators, and generous whitespace.
Use the equivalent white/near-black palette in light mode. Avoid indigo primary
buttons, colored cards, dashboard tiles, and nested boxes around every link.

- Header: compact outlined product icon, BrowserBits wordmark, and labeled
  settings/workspace icon buttons, followed by a subtle divider.
- Workspace: “Extracted links” heading, scope/result subtitle, selected-count
  badge, pill search field, and All / Selected pill tabs.
- Rows: round checkbox, readable title over a muted URL, optional labeled
  external-link button, and ample vertical spacing. Keep native checkbox
  semantics even when styled as a round control.
- Bulk area: divider, “Bulk action” legend, vertically stacked radio options,
  and one high-contrast full-width pill action button with an icon and count.
- Settings: a centered, width-limited page with capability headings, dividers,
  label/description rows, right-aligned checkboxes, and stacked format radios.
  Include a small live copy-output preview. Expand groups by default; collapse
  only when space warrants it. Do not add empty future capability groups.

The screenshot's outer rounded border suits the options container; extension
popup/panel edges already provide a boundary, so avoid wasting narrow-panel
space on another large inset frame. Scale screenshot spacing to extension width
rather than copying its display size. Mock/demo captions appear only in design-stage B
fixtures and disappear when the corresponding behavior becomes real.

Use local CSS tokens for background, surface, text, muted text, border, focus,
success, error, spacing, and radius. Default to `prefers-color-scheme`; explicit
appearance overrides it on all three surfaces. Use `color-scheme` for native
controls. Use system fonts at 13–14px, 18–20px workspace headings,
4/8/12/16/24px spacing, 8px standard radii, and fully rounded search, tab, badge,
and primary-action controls. Keep borders subtle and emphasis restrained.

Use semantic buttons, search inputs, checkbox labels, headings, and lists. Keep
visible focus, keyboard access, sufficient contrast in both themes, and accessible
names on icon buttons. Announce success/loading with `role="status"`, errors
with `role="alert"`. A native dialog provides focus containment, Escape/cancel,
and focus return. Wrap long URLs and allow toolbars to wrap at 320px. Keep bulk
actions reachable without covering results. No required animation.

Distinguish first-use empty state, no extracted links, no filter matches, loading,
permission/access errors, and action success. Loading disables only competing
actions; failed refresh retains previous results labeled as previous results.

## Proposed source structure

Keep existing files until a concrete phase needs to extend or move them. This is
a map of responsibilities, not a requirement to scaffold empty files.

This tree matches the roadmap's Wave 0 and Wave 1 ownership. The earlier
`options/`, `offscreen/`, `background/contextMenus.ts`, and
`tools/{registry.ts,types.ts}` entries are superseded.

```text
apps/toolbox/
  docs/UI-DESIGN.md
  manifest.config.ts                  # retain CRXJS; add entries as used
  vite.config.ts
  src/
    popup/{index.html,main.tsx,App.tsx,QuickActions.tsx,popup.css}
    sidepanel/{index.html,main.tsx,PanelApp.tsx,tools.ts,panel.css} # tools.ts: static list
    background/index.ts
    tools/<id>/{<Name>Tool.tsx,<id>.css} # one folder per tool, e.g. json, links
    components/                        # InputArea, OutputPreview, CopyButton,
                                       # StatusMessage, header, settings, hooks
    styles/{tokens.css,controls.css}
    lib/                               # pure, unit-tested logic
    dom/selectLinks.ts                  # self-contained injected picker
    platform/                          # Chrome adapters: injection, tabs
```

No app-to-app imports or new shared packages. Add HTML build entries only when
used; verify CRXJS emits side-panel and injected assets in production.

## Registry and execution boundaries

Keep three concepts distinct:

| Concept      | Responsibility                               | Toolbox examples                                                   |
| ------------ | -------------------------------------------- | ------------------------------------------------------------------ |
| Tools        | Compose operations into useful user actions  | URL Tools, Link Extraction                                         |
| Surfaces     | Present tools and collect user intent        | Popup, context menu, side panel, options                           |
| Capabilities | Supply underlying logic and browser adapters | URL parsing/cleanup, link formatting, clipboard writes, tab access |

A tool can appear on multiple surfaces; a surface can host multiple tools.
Capabilities must not depend on a particular surface. Pure capabilities stay in
`lib/`; DOM capabilities stay in `dom/`; Chrome adapters stay in `platform/`.
Tools compose these boundaries rather than reimplementing them per surface.
“Capability” describes a responsibility, not a requirement to create a package:
keep Toolbox-specific capabilities local, reuse existing shared packages where
appropriate, and extract only when a concrete consumer justifies the boundary.

**Superseded:** the next two paragraphs. The panel uses the static
`src/sidepanel/tools.ts` list of `{ id, group, label, description, View }` and
no action metadata, executor, or dispatcher. Reconsider only when the roadmap
schedules surfaces that need shared actions, such as context menus.

Use a static typed array with tool ID, name, description, local icon key,
category, supported entry points, and actions. Each action declares its stable
ID, label, entry points, execution target (extension document, worker/offscreen,
or injected DOM), and requirements (page metadata, DOM access, selection,
optional bookmark permission, confirmation). Availability is checked again by
the executor; disabled UI alone is insufficient.

Keep metadata free of React and Chrome imports so the service worker can use it.
Use a small explicit UI map keyed by tool ID for optional workspace and settings
components. Use a typed action-ID dispatcher for executors. This allows a new tool
to supply metadata, actions, and optional views without dynamic discovery,
dependency injection, plugin loading, or a general workflow engine.

Pure URL cleanup, formatting, link deduplication, filtering, and serialization
stay in `lib/`. DOM reads belong in `dom/`; Chrome calls in `platform/` and
background entry points; React owns presentation and interaction state.

## Extraction contract and panel handoff

**Status:** page, selected-text, and DOM-region modes are future roadmap items
(“Extract all links” and the selection tools), each needing its own spec.
Drag-select links ([DRAG-LINKS-MVP.md](DRAG-LINKS-MVP.md)) ships first and sets
the shared limits: any collection stored in session storage follows its caps
(1,000 links, 2,048-character URLs, 300-character labels, 2 MB per record),
which replace the 5,000-occurrence cap below. Bookmark and new-window bulk
actions are not scheduled.

Expose distinct, clearly labeled scopes rather than one ambiguous “selection”:

| Mode                      | Inclusion rule                                                      | Example                                                      |
| ------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------ |
| Page links                | All eligible anchors in the target document                         | Whole-page collection                                        |
| Selected text links       | A text range positively overlaps an anchor's text                   | Selecting part of “React Reference” includes its destination |
| Selected DOM region links | All eligible descendant anchors of an explicitly chosen DOM element | Selecting a card includes its text and image-only links      |

Selected DOM region is an element-picker mode, not an expansion to the text
range's common ancestor (which could accidentally collect the entire page).
Start a temporary injected picker on an explicit gesture; highlight the hovered
element, click to choose it, Escape to cancel, and suppress the intercepted
navigation. Snapshot its descendant links immediately, then remove overlay and
listeners on completion, cancellation, or failure. If the chosen element is
itself an anchor, include it. Show a distinct scope label in the workspace.
A geometric drag-to-select rectangle is a separate mode, not implied by
DOM-region extraction. Its independently scoped MVP is specified in
[DRAG-LINKS-MVP.md](DRAG-LINKS-MVP.md); it is not part of the initial
page/text/DOM-region extraction phase described here.

1. Capture the initiating tab ID, window ID, URL, and requested scope. For a
   context-menu selection, also capture `frameId`. Invoke `sidePanel.open()` in
   the user-gesture handler before awaiting storage, settings, or extraction.
   Start extraction immediately; selection ranges must be read before focus or
   navigation can invalidate them. Never silently fall back from selection to page.
2. Inject a self-contained isolated-world function using
   `chrome.scripting.executeScript`. Popup page/selection extraction targets the
   main frame; context-menu extraction targets its exact frame. Do not claim
   cross-origin iframe, closed shadow DOM, or text-input selection support.
3. Page mode reads `a[href]` in document order, resolving relative URLs against
   `document.baseURI`. Selected-text mode reads non-collapsed ranges and includes
   an anchor when a selected range overlaps its text nodes with positive extent;
   merely touching a boundary does not count. Selecting part of a link includes
   its full destination and full normalized label. Multiple ranges form a union.
   An empty/lost selection returns a specific “select page text and retry” state.
4. Accept HTTP(S) destinations only. Skip empty hrefs and unsafe/unsupported
   schemes. Retain eligible occurrences with row ID, resolved URL, hostname,
   label, and extraction index. When deduplication is enabled, keep the first
   occurrence of each resolved URL; fragments distinguish destinations. Normalize
   labels with URL fallback. Return plain serializable data, never HTML.
5. Store request status and results in `chrome.storage.session` keyed by window
   and request ID, including source metadata. The panel subscribes before its
   initial read; request IDs prevent late old results replacing newer requests.
   Render loading/error from stored status so a closed popup or restarted worker
   does not lose a completed handoff. Never depend on an already-mounted panel.
6. Panel React state retains results, filter, selected row IDs, All / Selected
   view, bulk action, and current tool while mounted.
   Switching tools must not unmount and discard that state. Session handoff data
   lasts only for the browser session; keep only the latest request per window,
   clear on window close, and provide Clear results. Do not persist extracted
   links to local storage or expose session storage to content scripts.

Cap extraction at 5,000 eligible link occurrences per request to bound DOM work, rendering,
and session storage. Show a truncation notice; never imply truncated results are
complete. Catch storage quota errors and keep previous results. Use request-ID
checks after asynchronous work and invalidate results if source navigation makes
their attribution unreliable. Browser selection timing is a required production
integration check; `selectionText` cannot reconstruct lost DOM ranges.

## Manifest and clipboard requirements

Planned permissions, mapped to the roadmap. Only `activeTab`, `storage`,
`sidePanel`, and optional `tabs` are in the manifest today. The Firefox build
drops `sidePanel` and declares `sidebar_action` instead.

| Permission / entry                     | When needed                          | Justification                                             |
| -------------------------------------- | ------------------------------------ | --------------------------------------------------------- |
| `activeTab` (existing)                 | Shipped                              | Gesture-scoped page metadata and host access              |
| `sidePanel`, `side_panel.default_path` | Shipped                              | Explicit workspace opening via `chrome.sidePanel.open`    |
| `storage` (existing)                   | Shipped; session handoff in Wave 1b  | `chrome.storage.local`, `session`, and change listeners   |
| Optional `tabs`                        | Shipped (panel follows tab switches) | Requested from **Follow tabs automatically**; removable   |
| `scripting`                            | Wave 1b (drag-select links)          | Gesture-scoped DOM access via `executeScript`             |
| Optional `bookmarks`                   | Not scheduled                        | Request on explicit confirmation, then `bookmarks.create` |
| `contextMenus`                         | Not scheduled (Automate, later)      | `chrome.contextMenus.create` and click handling           |
| `offscreen`, `clipboardWrite`          | Not scheduled (context-menu copy)    | Clipboard execution without a focused extension document  |
| `options_ui`                           | Superseded                           | No options page                                           |

The rest of this section applies when context-menu copy is scheduled.

Popup/panel copies continue using `navigator.clipboard.writeText` on direct button
gestures. A service worker cannot use DOM clipboard APIs. Direct context-menu
copy therefore needs a bundled offscreen document with the `CLIPBOARD` reason,
runtime messaging, and `clipboardWrite`; do not inject clipboard writes into
arbitrary pages or silently open the workspace for a simple copy. Reuse a single
offscreen document, serialize copy requests, correlate acknowledgments, and
surface failure through an action badge plus details on next popup open. Clear
the badge after a successful retry. Verify the actual clipboard method in Chrome
127: the official offscreen clipboard sample uses a DOM copy command because
offscreen documents cannot gain focus. Keep that compatibility detail isolated.

Request optional bookmark access directly from the confirmation button gesture,
before unrelated awaits; handle denial without losing results. No required
`tabs` (it stays optional), `windows`, clipboard-read, notifications, persistent host permissions, declarative
content scripts, or backend are needed. Creating a window does not itself need
the `tabs` permission. Reopening a panel is not a new grant of page access:
`activeTab` can expire on navigation, so every extraction handles rejection.

Chrome references checked during design:
[side panel](https://developer.chrome.com/docs/extensions/reference/api/sidePanel),
[activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab),
[offscreen documents and clipboard sample](https://developer.chrome.com/docs/extensions/reference/api/offscreen).

## Design stages (history)

Execution now follows the roadmap's waves; these stages record how this design
was staged and what remains reusable.

1. **Stage A:** architecture document only. Done.
2. **Stage B:** production side panel, local tokens, and appearance modes. Done
   for popup and panel; the options page and registry are superseded.
3. **Stage C:** persistent appearance preference. Done. Persisted URL defaults,
   the fragment option, context-menu copies, and clipboard routing are not
   scheduled; Title + URL moves to roadmap Wave 0.
4. **Stage D:** page, selection, and DOM-region extraction with filters,
   confirmations, and optional bookmarks. Replaced by drag-select links (Wave
   1b) followed by separately specified link tools. Its test list remains a
   useful checklist for those tools: default deduplication, preserved
   occurrences and order, filters, hidden selections, serializers, request
   races, partial bulk failures, range intersections, picker cleanup, relative
   URLs, excluded schemes, and exact tab counts in confirmations. Do not
   unit-test Chrome loading.

For implementation work, run root typecheck, lint, format check and Vitest;
build Toolbox and inspect its generated MV3 manifest. Manually load the production
build in Chrome and verify all surfaces, worker restart, cold/already-open panel
handoff, selection retention, restricted pages, navigation, optional permission
denial, bulk cancellation, and partial failure reporting.
