# Toolbox capability roadmap

Status: draft  
Apps: Toolbox  
Packages: none proposed

## Goal

Grow Toolbox from its current page-link copier into a coherent, local-first set
of browser utilities for capturing, transforming, reviewing, and reusing browser
information. Deliver the first useful capture-and-transform workflow without
changing the popup into a crowded settings panel.

## Non-goals

- Cross-device transfer in this roadmap's implementation scope. It remains on
  hold until a server/relay, pairing, security, retention, and operating-cost
  design exists.
- A general automation engine, user-authored scripts, or action recording in
  the initial releases.
- A new shared package, extension-to-extension messaging, or a broad permission
  grant for speculative reuse.
- Implementing cross-device transfer, full-page capture, downloaded-file
  renaming, or similarly rough capabilities in the current roadmap.

## Assumptions and decisions

- Keep the popup as a small launcher for direct, one-click actions. Put choices,
  lists, filters, previews, and multi-step work in the side-panel workspace, in
  line with [UI-DESIGN.md](../UI-DESIGN.md).
- Organize the command palette around these groups: **Capture**,
  **Transform**, **Navigate**, **Organize**, **Transfer** (paused), and
  **Automate** (later). Use tabs or nested navigation so the user can browse a
  focused group instead of facing a flat catalog. Do not show empty groups
  before they contain an available tool.
- Use the capture → review → transform → destination product model. Actions
  that copy, open tabs, create bookmarks, or export data remain explicit user
  actions; extraction never silently performs them.
- Start with URL formatting/cleanup and link collection because they provide a
  useful local workflow without a backend. The detailed picker contract in
  [DRAG-LINKS-MVP.md](../DRAG-LINKS-MVP.md) is the implementation source for
  that feature; this roadmap sequences it with independent utilities.
- The command palette is the intended organization model: use a hierarchical
  or tabbed structure to keep a large tool list navigable. Build only the
  concrete structure needed by the shipped tools; avoid a generic registry or
  search framework that adds no current value. Context menus can follow later.
- Preserve existing current-page copy behavior and appearance settings. Any
  permission change must be justified by a concrete shipped feature and checked
  against least-privilege guidance.
- Clipboard history means items explicitly copied through Toolbox. Browsers do
  not expose a general clipboard read history to extensions. Do not imply that
  Toolbox monitors clipboard contents.
- Browser history and recently closed tab search, browser-wide tab search, and
  tab session restore depend on additional Chrome APIs/permissions. Treat each
  as a separate permission/privacy review before implementation.

## User flows

1. From the popup, copy the current page as a Markdown link or clean URL, or open
   the side panel for formatted output and a preview.
2. In the side panel, select links from the current page (drag-selection MVP),
   review the source-attributed results, choose URLs or Markdown, and copy the
   selected results.
3. Paste or provide URLs to batch-format, deduplicate, clean, or open them after
   reviewing the resulting list and confirming the tab-opening action.
4. Use independent local text/data tools in the side panel without needing a
   selected page, account, or network service.
5. In a later stage, search browser history/tabs or restore a saved session with
   clear source, retention, and permission boundaries.

## Affected surfaces and boundaries

- Extend `apps/toolbox` only. Popup remains a concise action launcher; the side
  panel owns tool selection, input, review, filtering, and output previews.
- Keep pure URL/text/JSON/YAML/CSV transformations in app-local pure modules
  initially. Extract a package only alongside a concrete second consumer and a
  stable app-independent API.
- Page extraction and selection require a temporary, user-initiated page
  capability. Follow the scripting, isolated-world, bounded result, source
  attribution, and `chrome.storage.session` handoff contract in
  `DRAG-LINKS-MVP.md`.
- Network-free tools must work offline. No captured page content or clipboard
  item is sent off-device in the local phases.
- Do not make a tools registry, command search, settings framework, or
  cross-device service a prerequisite for shipping individual tools.
- The palette's group names are product navigation, not a mandate for separate
  packages or a generalized command framework.

## Data, permissions, and compatibility

- Retain current `activeTab`, `storage`, and `sidePanel` permissions for the
  existing behavior. The drag-link MVP adds `scripting` as documented in its
  spec. Review generated MV3 manifests after each affected build.
- URL and text transforms are in-memory unless the user explicitly saves a
  snippet or template. Every input tool rejects input over 1,000,000 characters
  with a clear message instead of freezing the panel.
- Clipboard history follows the policy in
  [Clipboard history policy](#clipboard-history-policy).
- CSV export, when it is taken off hold, quotes every cell per RFC 4180 and
  prefixes any cell beginning with `=`, `+`, `-`, `@`, tab, or carriage return
  with `'`, so page-controlled labels cannot run as spreadsheet formulas.
- Markdown output escapes `\`, `[`, and `]` in labels and keeps URLs byte-exact,
  using the `<…>` destination form only when the URL has unbalanced
  parentheses or spaces (`lib/pageLink.ts`). Reuse it for every Markdown output.
- Drag-link results are temporary session data, source-attributed, validated,
  and bounded as specified by `DRAG-LINKS-MVP.md`; they are not synced.
- Do not add `history`, `tabs`, `bookmarks`, `downloads`, `contextMenus`, or
  broad host permissions until a selected feature requires them. Document the
  exact API call and user-visible reason for every permission.
- Cross-device work requires an explicit threat model and service design for
  pairing, authorization, encryption in transit, expiration, payload limits,
  revocation, and file/photo handling before coding starts.

## Interfaces

- Keep each transform as a deterministic input → output operation with
  explicit options; the UI owns preview and copy/download/open actions.
- Link collections preserve extraction order, source metadata, stable item
  identity, and the user's selection. URL cleanup is opt-in for extracted links
  unless a tool explicitly says otherwise.
- Any future clipboard-history record stores only a value Toolbox itself wrote,
  with a timestamp and format/source metadata; it must not read the system
  clipboard in the background.
- Any future persistent tab/session record needs a versioned schema, explicit
  save/restore action, and behavior for closed or unavailable tabs.

### Clipboard history policy

Decided for when clipboard history is built; it stays out of the first waves.

- **Off by default.** Enabling it is an explicit setting. Toolbox records only
  values it wrote itself and never reads the system clipboard.
- **Session-only, expiring.** Unpinned items live in `chrome.storage.session`,
  so they disappear when the browser closes, and expire after 24 hours even if
  the browser stays open. Prune expired items on every read and write; do not
  add `alarms` just for cleanup.
- **Bounded.** At most 50 unpinned items. Items over 10,000 characters are not
  saved, and the panel says so.
- **Sensitive-looking values are never saved.** Skip URLs whose query or
  fragment contains parameter names such as `token`, `access_token`,
  `id_token`, `refresh_token`, `code`, `key`, `api_key`, `sig`, `signature`,
  `X-Amz-Signature`, `password`, `secret`, `auth`, or `session`; URLs with
  `user:password@` credentials; and JWT-shaped strings. Show
  “Not saved: may contain sensitive data” with an icon and text, not color
  alone. Detection is heuristic; the UI must not promise it catches everything.
- **Controls.** Per-item delete and Clear all (unpinned items).
- **Pins.** The user can pin up to 15 items. Pins are an explicit request to
  keep something, so they are stored in `chrome.storage.local`, survive restarts,
  and do not expire. They are removed only by unpin/delete. Sensitive-looking
  values are never saved, so they can never be pinned. Show that pinned items
  stay on this device until removed.
- Pins overlap with the Organize ideas “lightweight bookmark” and “remember this
  page”. Resolve that overlap before building either.

## Phases and parallelism

| Phase                             | Scope                                                                                                                                                                                                                                                                                                                             | Depends on                                                                                                                       | Parallel work                                                                                                                                                                                                                                                                                                             |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0. Foundation                     | Split the side-panel shell out of `App.tsx`; grouped palette navigation; shared output components; Markdown escaping fix; copy page title + URL; drag-links feasibility spikes                                                                                                                                                    | Existing Toolbox UI and access model                                                                                             | Lead only. Spikes are throwaway and may run alongside the shell work. See [Wave 0](#wave-0-lead-only-sequential).                                                                                                                                                                                                         |
| 1. Quick utilities                | Bulk URL conversion and deduplication; open multiple URLs; JSON formatter/validator; timestamp converter; URL and Base64 encode/decode. Drag-select links runs as a separate single-agent track. **On hold:** URL formatter “improvements” (unspecified), text transforms (unspecified), QR generator (needs a library)           | Wave 0 shell contract; local pure functions                                                                                      | Four disjoint lanes; see [toolbox-wave-1-lanes.md](toolbox-wave-1-lanes.md). Bulk URLs and open-multiple share one lane and parser.                                                                                                                                                                                       |
| 2. Link capture                   | Extract all page links; filter/search, deduplicate, select; copy as Markdown. **On hold:** JSON/CSV export (until the collection contract is stable; CSV follows the escaping rule above); image/email/table extractors (unspecified)                                                                                             | Drag-links result model; user-initiated page access; extraction safety/limits                                                    | Reuses the drag-links collection model. Each tool needs its own short spec before it joins a wave.                                                                                                                                                                                                                        |
| 3. Browser recovery               | Search history and recently closed tabs; search open tabs; recover link collections from history; tab deduplication; save/restore tab groups or sessions; copy tab URLs                                                                                                                                                           | Permission/privacy review; explicit opt-in and disabled-by-default behavior for sensitive capabilities; retention and restore UX | History search and open-tab search can proceed independently after permission decisions. Session save/restore depends on a versioned session record but not history search. “Find original page” depends on history lookup and link provenance/search semantics. Scroll-position restore is a separate feasibility spike. |
| 4. Clipboard and snippets         | Toolbox copy history with pins, per the [policy](#clipboard-history-policy). **On hold:** snippets/templates (template semantics undefined); selected text as Markdown/HTML (needs an HTML-to-Markdown library and sanitization); code block copy without line numbers (per-site heuristics, may need persistent content scripts) | Storage schema for session items and local pins                                                                                  | Clipboard history can be one lane once its storage schema is written.                                                                                                                                                                                                                                                     |
| 5. Cross-device transfer (paused) | Send current tab, selected links/text, multiple tabs; receive text/links/photos/files; temporary paired-device clipboard; expiring one-time sessions                                                                                                                                                                              | New server/relay, pairing and security design, payload/expiration policy, operational ownership                                  | No implementation or UI exploration until the service architecture and threat model are decided. No server is added to this repo for now.                                                                                                                                                                                 |
| Later or paused                   | Context menu; custom search shortcuts and transformations; action replay                                                                                                                                                                                                                                                          | Stable tool set; per-feature permissions and API feasibility; command/shortcut conflict handling                                 | Context-menu actions and custom shortcuts are individually separable. Action replay comes last because it composes and persists other tools.                                                                                                                                                                              |

### Command palette groups and catalog

The palette has six product groups. This catalog includes existing roadmap
capabilities and newly added ideas from the provided reference. Items marked
**(NEW)** were not already present in the roadmap. “Later” and “paused” are
availability states, not runnable commands.

Status labels:

- **Shipped** — already in Toolbox.
- **Wave 0 / Wave 1 / Wave 1b** — scheduled; see [Execution plan](#execution-plan).
- **Next (spec)** — concrete enough to schedule after its short spec is written.
  Most need page access through the `scripting` permission that drag-links adds.
- **ON HOLD (library)** — needs a new dependency; held by decision.
- **ON HOLD (unspecified)** — too nebulous to build; reopen with a concrete proposal.
- **BLOCKED (permissions)** — waits for the Browser Recovery permission/privacy brief.
- **Paused / Later** — not scheduled.

A group appears in the palette only once it contains a shipped tool. After
Wave 1 that is Capture, Transform, and Navigate.

| Group        | Tool                                                                  | Status                                                                                |
| ------------ | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Capture      | Copy page link (URL / Markdown)                                       | Shipped                                                                               |
| Capture      | Copy page title + URL                                                 | Wave 0 (a panel format; the popup keeps its three buttons)                            |
| Capture      | Select links on page                                                  | Wave 1b (after spikes)                                                                |
| Capture      | Extract all links                                                     | Next (spec), reuses the drag-links collection model                                   |
| Capture      | Extract headings **(NEW)**                                            | Next (spec); page text is untrusted (see security review)                             |
| Capture      | Capture selection with source **(NEW)**                               | Next (spec); merge with “copy link + quote”; selection-read spike first               |
| Capture      | Copy page selection                                                   | Next (spec); same selection adapter as above                                          |
| Capture      | Extract images, emails, or tables                                     | ON HOLD (unspecified)                                                                 |
| Capture      | Copy selected text as Markdown/HTML                                   | ON HOLD (library: HTML-to-Markdown and sanitization)                                  |
| Capture      | Copy code blocks without line numbers                                 | ON HOLD (unspecified: per-site heuristics)                                            |
| Capture      | Quick clipping **(NEW)**                                              | ON HOLD (unspecified: what is clipped, where it is kept)                              |
| Transform    | URL cleaner / tracking removal                                        | Shipped                                                                               |
| Transform    | URL formatter “improvements”                                          | ON HOLD (unspecified)                                                                 |
| Transform    | Bulk URL conversion and deduplication                                 | Wave 1, lane C                                                                        |
| Transform    | JSON pretty-print/minify/validate                                     | Wave 1, lane A                                                                        |
| Transform    | Timestamp conversion                                                  | Wave 1, lane B                                                                        |
| Transform    | URL encode/decode; Base64 encode/decode                               | Wave 1, lane D                                                                        |
| Transform    | Copy link + quote **(NEW)**                                           | Next (spec); needs the selection adapter                                              |
| Transform    | Copy canonical URL **(NEW)**                                          | Next (spec); cross-site canonical URLs need an explicit warning (see security review) |
| Transform    | Text case/whitespace cleanup                                          | Next (spec): list the exact operations first                                          |
| Transform    | Remove formatting **(NEW)**                                           | ON HOLD (unspecified: panel inputs already paste as plain text)                       |
| Transform    | YAML/CSV conversion                                                   | ON HOLD (library)                                                                     |
| Transform    | HTML table to Markdown/CSV                                            | ON HOLD (unspecified; CSV escaping rule applies)                                      |
| Transform    | QR generator                                                          | ON HOLD (library)                                                                     |
| Navigate     | Open multiple URLs                                                    | Wave 1, lane C (shares the bulk URL parser)                                           |
| Navigate     | Deep-link to selected text **(NEW)**                                  | Next (spec): text-fragment URLs (`#:~:text=`); the link exposes the quoted text       |
| Navigate     | Page reading time/statistics **(NEW)**                                | Next (spec); the injected script returns numbers only                                 |
| Navigate     | Search open tabs                                                      | BLOCKED (permissions: `tabs`)                                                         |
| Navigate     | Search history and recently closed tabs                               | BLOCKED (permissions: `history`, `sessions`)                                          |
| Navigate     | Deduplicate tabs                                                      | BLOCKED (permissions: `tabs`)                                                         |
| Navigate     | Reopen closed context **(NEW)**                                       | BLOCKED (permissions) and ON HOLD (unspecified)                                       |
| Navigate     | Find original/source page for a link                                  | ON HOLD (unspecified)                                                                 |
| Navigate     | Scroll marker **(NEW)**; navigate to saved scroll position            | ON HOLD (feasibility; stores browsing locations; prefer text-fragment deep links)     |
| Navigate     | Bookmark selection + location **(NEW)**                               | ON HOLD (unspecified; needs optional `bookmarks` or persistent page text)             |
| Navigate     | Link preview **(NEW)**                                                | REJECTED (security): fetching links sends cookies and can trigger GET side effects    |
| Organize     | Clipboard history with pins                                           | Next (spec): [policy](#clipboard-history-policy) decided; storage schema needed       |
| Organize     | Copy tab URLs as a formatted list                                     | BLOCKED (permissions: `tabs`)                                                         |
| Organize     | Save/restore tab sessions or groups; sort/group tabs                  | BLOCKED (permissions: `tabs`, `tabGroups`)                                            |
| Organize     | Snippets/templates                                                    | ON HOLD (unspecified: template semantics)                                             |
| Organize     | Local notes **(NEW)**; page-specific notes **(NEW)**                  | ON HOLD (persistent user content; uninstall deletes it; needs export first)           |
| Organize     | Lightweight bookmark **(NEW)**; “remember this page” **(NEW)**        | ON HOLD (overlaps clipboard pins)                                                     |
| Transfer     | All transfer tools                                                    | Paused                                                                                |
| Automate     | Shortcuts, command search, custom search, context menu, action replay | Later                                                                                 |
| Paused ideas | Full-page screenshot/capture; screenshot + URL; download renaming     | Paused                                                                                |

Tab/session features may later share app-independent logic with Task Dock if a
concrete second consumer exists.

Cross-device transfer remains paused pending a server and security design.
Full-page capture, screenshot + URL, and download renaming remain paused and are
not offered as ready-to-build commands. **Shared infrastructure** (storage
wrappers, settings, permission prompts, messaging, and context-menu helpers) is
an implementation concern, not a user-facing palette group; add only concrete
app-local helpers as needs arise.

### Security review of the NEW ideas

Default stance: page content is untrusted, every page read is gesture-started
and minimal, nothing local is sent over the network, and anything stored
persistently is opt-in, bounded, and free of sensitive-looking values. A NEW
idea leaves ON HOLD only when its spec answers every risk listed for it here.

**Rules for every capture tool that reads the page**

- Read only after an explicit gesture, through the `activeTab` + `scripting`
  path that drag-links establishes. No declarative content scripts and no
  persistent host access.
- The injected function returns the minimum the tool needs, as plain bounded
  data. Reading time returns counts, not page text.
- Page-derived text is untrusted. Render it as text, cap its length, and escape
  it before emitting Markdown. Titles already escape `\`, `[`, `]`, `<`, and `>`
  (`lib/pageLink.ts`). Labels, headings, and quotes need a shared Markdown text
  escaper that also neutralizes line-leading block syntax (`#`, `>`, `-`, `1.`,
  fences). The lead builds it once, in `src/lib/`, before the first such tool.
- Never send captured content off-device, and never fetch a link to enrich it.

**Per-idea risks**

| Idea                                              | Risk                                                                                                                                                                                                                            | Defensive requirement                                                                                                                                                                                                                                                                  |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Extract headings                                  | Page-controlled text becomes Markdown (injection, oversized output). Hidden or decorative headings mislead.                                                                                                                     | Shared escaper; cap 500 headings and 300 characters each; visible headings only; text output, no HTML.                                                                                                                                                                                 |
| Capture selection with source / Copy link + quote | Selection may be lost when focus moves to the panel. Selected text may be private (email, documents). Quote syntax can be broken by page text.                                                                                  | Selection-read spike first. Cap 20,000 characters and report truncation. Plain-text blockquote with the shared escaper. Preview before copy. Never store the quote.                                                                                                                    |
| Copy canonical URL                                | `link[rel=canonical]` is page-controlled: a malicious page can point it at another site, so the user copies a link that is not the page they are on. Multiple or relative tags are ambiguous.                                   | HTTP(S) only, resolved against `document.baseURI`. Exactly one tag, otherwise “no single canonical URL”. If its origin differs from the page's, show both URLs and a text warning (“points to a different site”) and require an explicit choice. Never replace the page URL silently.  |
| Deep-link to selected text                        | The URL now contains the selected text, so whoever receives it sees that text, and it lands in their history. Incorrect encoding breaks the link.                                                                               | Preview the full link and say that it includes the selected text. Percent-encode `-`, `&`, and `,` as the text-fragment syntax requires. Use `textStart,textEnd` for selections over 300 characters. Handle an existing fragment. Explain that text may not be found on dynamic pages. |
| Page reading time/statistics                      | Reading `innerText` of a huge DOM can stall the page.                                                                                                                                                                           | Cap at 2,000,000 characters and say “at least” when capped. Return numbers only.                                                                                                                                                                                                       |
| Quick clipping                                    | Persistent storage of arbitrary page content.                                                                                                                                                                                   | ON HOLD until the saved-items model below exists.                                                                                                                                                                                                                                      |
| Remove formatting                                 | Tempts reading the system clipboard, which Toolbox must never do.                                                                                                                                                               | ON HOLD. If built, it works only on text pasted into a panel input.                                                                                                                                                                                                                    |
| Reopen closed context                             | Needs `sessions` and `tabs`, exposing browsing history.                                                                                                                                                                         | BLOCKED behind the Browser Recovery permission brief; optional permissions only.                                                                                                                                                                                                       |
| Scroll marker / saved scroll position             | Stores a persistent record of where the user was on which page, which works like browsing history. Positions break when layout changes.                                                                                         | ON HOLD. Prefer text-fragment deep links, which need no storage.                                                                                                                                                                                                                       |
| Bookmark selection + location                     | Needs optional `bookmarks` or persistent page text plus URLs.                                                                                                                                                                   | ON HOLD until the saved-items model and a permission decision.                                                                                                                                                                                                                         |
| Link preview                                      | Fetching a link from the extension sends the user's cookies, can trigger side effects on GET links (logout, unsubscribe, one-time tokens), reaches intranet hosts, and needs broad host permissions.                            | **REJECTED.** A network-free alternative would be a link inspector showing the decoded host, punycode/IDN lookalikes, and redirect-wrapper targets (`?url=`, `?q=`), which needs its own spec.                                                                                         |
| Local notes / page-specific notes                 | User-authored content in unencrypted `chrome.storage.local`; uninstalling deletes it without warning. Page notes are keyed by URL, creating a browsing record, and showing “note exists” on every page would need broad access. | ON HOLD. Requires export before launch, plain-text rendering (no Markdown or HTML), quota handling, lookup only when the user opens Toolbox, and keys stripped of query and fragment.                                                                                                  |
| Lightweight bookmark / “remember this page”       | Duplicates browser bookmarks and clipboard pins; persistent URLs may carry tokens.                                                                                                                                              | ON HOLD; merge into the saved-items model.                                                                                                                                                                                                                                             |

**Bottlenecks the NEW ideas create**

1. **The page-access path (critical path).** Seven NEW ideas need `scripting`
   and the injection pattern that Wave 1b builds. None can start before Wave 1b
   lands; afterwards they can run in parallel, one lane per tool.
2. **Selection reading.** Capture selection, link + quote, and deep links all
   depend on reading the selection after the user opens the popup or panel. One
   spike decides this for all three.
3. **The shared Markdown text escaper.** It is lead-owned and must exist before
   any capture lane, or each lane will invent its own.
4. **A single saved-items model.** Clipboard pins, notes, page notes,
   lightweight bookmarks, “remember this page”, quick clips, and scroll markers
   all persist user data. Building them separately would create several stores
   with separate quotas, retention rules, and sensitive-data handling. Design
   one versioned local schema first, with a 10 MB quota budget, export,
   per-item delete, the sensitive-value filter from the clipboard policy, and
   uninstall warnings. Until then these ideas stay ON HOLD.
5. **The permission brief.** Reopen closed context, tab tools, and bookmarks
   wait on it.

### Parallelism summary

- **Safe to build in parallel:** independent pure transformations (bulk URLs,
  JSON, timestamps, encode/decode) once the Wave 0 shell contract exists; export
  encoders after the collection data shape is agreed.
- **Must be sequenced:** agree on the extracted-item/source contract before
  implementing multiple capture modes and exporters; finish the drag picker and
  worker/session handoff together before exposing the launcher; finish URL
  parsing/dedup review before bulk-open behavior; define storage and retention
  before clipboard history or saved sessions.
- **Blocked by product/architecture decisions:** browser history/tab permission
  opt-in UX, whether browser-recovery domain logic belongs in a package for a
  future Task Dock app, and scroll-position navigation feasibility. These are
  decision/research gates, not reasons to block local utilities. Clipboard
  retention is decided in the [policy](#clipboard-history-policy).
- **Paused:** cross-device transport, full-page capture, screenshot capture,
  downloaded-file renaming, and other rough/unvalidated capabilities. Do not
  schedule implementation until product value and feasibility are clearer.

## Acceptance criteria

- [ ] Current popup still exposes the existing direct copy actions and opens the
      workspace; multi-step tools live in the side panel.
- [ ] URL formatting/cleanup and text/data transforms have deterministic,
      reviewable output before a copy, download, or open action.
- [ ] Bulk URL opening shows the parsed/deduplicated destinations and requires
      explicit confirmation that reports the number of tabs to open.
- [ ] Link capture shows source title/URL, supports reviewing and deselecting
      results, and never copies or opens links automatically.
- [ ] Extraction and stored local data have explicit size/count bounds and
      useful feedback when content is skipped or unavailable.
- [ ] Each newly added browser API permission has an inline manifest rationale
      and a corresponding code call; no broad host access is introduced for
      convenience.
- [ ] The command palette groups tools under Capture, Transform, Navigate,
      Organize, Transfer, and Automate, and does not expose paused ideas as runnable
      commands.
- [ ] The roadmap's dependency table accurately distinguishes parallel tools,
      sequenced integration, and work waiting on permission or architecture choices.
- [ ] Cross-device features remain explicitly held until a server/relay and
      security/retention design are approved.

## Verification

- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
- `pnpm format:check`
- `pnpm --filter toolbox build`
- Inspect `apps/toolbox/dist/manifest.json` for MV3 validity and least-privilege
  permissions after each implementation phase.
- Manually load the production build in Chrome and verify popup/side-panel flows,
  copy/open confirmation, extraction limitations, and any API-dependent features.

## Risks and open questions

- The command palette groups are Capture, Transform, Navigate, Organize,
  Transfer, and Automate. Wave 0 uses group tabs, then a tool list within the
  selected group, showing only non-empty groups. Revisit this if a group grows
  past what fits comfortably at 320px.
- Browser history, recently closed tabs, and all-window tab search change the
  permission and privacy profile. The preferred direction is disabled by
  default, with a clear user opt-in that triggers the relevant permission
  request. Confirm Chrome's API/permission behavior and whether permissions can
  be requested at enable-time before writing that feature brief.
- Browser recovery and tab-management logic may be useful to a future separate
  app, **Task Dock**, which could configure tabs around the user's current task.
  Decide package boundaries only when Toolbox and Task Dock have concrete,
  compatible consumers; do not extract a speculative package now.
- Cross-device transport remains paused. A server/relay, authentication,
  encryption, lifecycle, and operating-cost design is intentionally deferred.
- Full-page capture, downloaded-file renaming, and other rough ideas are paused
  until their product value and implementation constraints are clearer.

## Execution plan

Work proceeds in waves. Wave 0 is lead-only and removes the shared-file
bottleneck (`App.tsx`, `popup.css`, the tool switcher) so later lanes own
disjoint paths. Wave 1 runs four builder lanes in parallel, following
`.ai/skills/agent-swarm.md`. Drag-select links runs alongside as one
single-agent track (Wave 1b), because page injection, worker validation,
session state, and review UI share correctness boundaries.

Lane prompts and per-tool specs are in
[toolbox-wave-1-lanes.md](toolbox-wave-1-lanes.md). They are one-off briefs for
this wave, not reusable skills, so they live beside this roadmap rather than in
`.ai/skills/`.

Agents cannot load Chrome. Each lane reports its browser checks as
unverified; the lead's manual production-build check is sequential and is the
main integration bottleneck.

### Wave 0: lead only, sequential

- [ ] Commit these docs before creating any worktree; worktrees do not contain
      untracked files.
- [x] Reconcile the docs. Rename UI-DESIGN's “Phase 1–4” to “Design stage A–D”
      so they do not collide with this roadmap's phases. Mark its registry,
      options-page, and context-menu sections as superseded by this roadmap.
      Record that the popup gains exactly one new row, **Select links**
      (DRAG-LINKS-MVP), and otherwise keeps its three copy buttons.
- [x] Fix Markdown escaping: escape `\` in labels; use `<…>` destinations for
      URLs with unbalanced parentheses or spaces (`lib/pageLink.ts`, with tests).
- [ ] Give the side panel its own entry: `src/sidepanel/main.tsx` and
      `src/sidepanel/PanelApp.tsx`. The popup keeps `src/popup/App.tsx` with its
      current behavior and nothing panel-specific.
- [ ] Add grouped palette navigation in `src/sidepanel/tools.ts`: a static,
      hand-written array of `{ id, group, label, description, View }`. Show
      group tabs for non-empty groups, then the tools in the selected group.
      Every tool view stays mounted and is hidden with the `hidden` attribute
      when inactive, so switching never discards its state. No search or
      dynamic discovery.
- [ ] Add shared components in `src/components/`, which only the lead edits:
  - `InputArea({ label, value, onChange })` enforces the 1,000,000-character
    input cap and shows the rejection message.
  - `OutputPreview({ label, value })` shows exact output as text, never HTML.
  - `CopyButton({ text, label, disabled })` copies on a direct gesture and
    reports success only after the clipboard promise resolves; failure stays
    retryable.
  - `StatusMessage({ tone, children })` uses `role="status"`, or `role="alert"`
    for errors.
- [ ] Split styles into `src/styles/tokens.css` and `src/styles/controls.css`.
      Tool-specific CSS lives in `src/tools/<id>/<id>.css`.
- [ ] Move the existing tools into `src/tools/copy-page/` and
      `src/tools/clean-url/` as reference examples for the lanes. Add a
      **Title + URL** format to Copy page link (normalized title, newline, URL).
- [ ] Confirm the Wave 1 conventions in the lane file: no storage writes, no new
      dependencies, no edits outside owned paths.
- [ ] Validate: `pnpm typecheck`, `pnpm lint`, `pnpm test`,
      `pnpm format:check`, `pnpm --filter toolbox build`; inspect
      `dist/manifest.json` (permissions unchanged); manually check both surfaces
      in Chrome. Commit, then create worktrees.

### Drag-links spikes (alongside Wave 0)

- [ ] Run the four feasibility spikes in
      [DRAG-LINKS-MVP.md](../DRAG-LINKS-MVP.md): mutation policy, focus
      handoff, injected-code sharing, storage budget.
- [ ] Record results in DRAG-LINKS-MVP.md and revise its contract before Wave 1b.

### Wave 1: four parallel lanes

| Lane | Tool(s)                            | Group               | Owns                                                                                                                            |
| ---- | ---------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| A    | JSON formatter/validator           | Transform           | `src/tools/json/**`, `src/lib/json.ts`, `src/lib/json.test.ts`                                                                  |
| B    | Timestamp converter                | Transform           | `src/tools/timestamp/**`, `src/lib/timestamp.ts`, `src/lib/timestamp.test.ts`                                                   |
| C    | Bulk URLs, then Open multiple URLs | Transform, Navigate | `src/tools/bulk-urls/**`, `src/tools/open-urls/**`, `src/lib/urlList.ts`, `src/lib/urlList.test.ts`, `src/platform/openTabs.ts` |
| D    | URL and Base64 encode/decode       | Transform           | `src/tools/encode/**`, `src/lib/encoding.ts`, `src/lib/encoding.test.ts`                                                        |

- [ ] Every lane runs from its own worktree on the committed Wave 0 base.
- [ ] No lane edits `src/sidepanel/**`, `src/popup/**`, `src/components/**`,
      `src/styles/**`, `manifest.config.ts`, `package.json`, `pnpm-lock.yaml`,
      root config, or another lane's paths. Interface problems go to the lead.

### Wave 1b: drag-select links (single agent, after spikes)

- [ ] Owns `src/dom/**`, `src/lib/linkSelection.ts` (+ test),
      `src/platform/linkSelection.ts`, `src/tools/links/**`,
      `src/background/**`, the `scripting` entry in `manifest.config.ts`, and the
      one **Select links** row in `src/popup/QuickActions.tsx`. No Wave 1 lane
      touches these.
- [ ] Implements DRAG-LINKS-MVP.md as revised by the spikes, including the
      1,000-link, 2,048-character URL, 300-character label, and 2 MB record caps.

### Wave 1 integration: lead

- [ ] Merge lanes in order A, B, D, C, then 1b. Add one `tools.ts` entry per
      tool and resolve conflicts.
- [ ] Run the full validation. The generated manifest's only new permission is
      `scripting`, from Wave 1b.
- [ ] Manually check every tool in a production build: both themes, 320px panel
      width, keyboard use, exact clipboard output, the open-tabs confirmation
      count, and drag-links' manual checklist.
- [ ] Run `.ai/skills/adversarial-review.md` against the integrated diff and
      classify each finding as fixed, accepted, or rejected.

### Later waves

Each **Next (spec)** item gets a short spec (behavior, limits, owned paths,
acceptance) before it joins a wave. Capture tools that read the page reuse the
drag-links access path and the `scripting` permission. Before Browser Recovery,
write the permission/privacy brief: disabled by default, permissions requested
through `optional_permissions` after an explicit enable action (adding required
permissions in an update disables the extension until the user re-approves).
Recently closed tabs need `sessions`; open-tab titles and URLs need `tabs`.
Evaluate a future Task Dock consumer before extracting shared tab logic. Keep
transfer, full-page capture, download renaming, and the other ON HOLD items
unscheduled until a concrete proposal reopens them.
