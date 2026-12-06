# Toolbox capability roadmap

Status: draft  
Apps: Toolbox  
Packages: none proposed

Related: [toolbox-wave-1-lanes.md](toolbox-wave-1-lanes.md) (Wave 1 lane
briefs), [toolbox-future-tools.md](toolbox-future-tools.md) (everything on hold,
blocked, rejected, or paused), [DRAG-LINKS-MVP.md](../DRAG-LINKS-MVP.md), and
[UI-DESIGN.md](../UI-DESIGN.md) (visual and interaction rules).

## Goal

Grow Toolbox from its current page-link copier into a coherent, local-first set
of browser utilities for capturing, transforming, reviewing, and reusing browser
information. Deliver the first useful capture-and-transform workflow without
changing the popup into a crowded settings panel.

## Non-goals

- Anything in [toolbox-future-tools.md](toolbox-future-tools.md), including
  cross-device transfer, full-page capture, and download renaming.
- A server or relay in this repo.
- A general automation engine, user-authored scripts, or action recording.
- A new shared package, extension-to-extension messaging, or a broad permission
  grant for speculative reuse.

## Decisions

- **Popup:** a small launcher for direct, one-click actions. Its only planned
  addition is one **Select links** row (Wave 1b). Choices, lists, filters,
  previews, and multi-step work live in the side panel.
- **Palette:** six groups: **Capture**, **Transform**, **Navigate**,
  **Organize**, **Transfer** (paused), and **Automate** (later). The panel
  shows group tabs, then the tools in the selected group, and only groups that
  contain a shipped tool. After Wave 1 that is Capture, Transform, and Navigate.
  The tool list is a hand-written static array (`src/sidepanel/tools.ts`), not a
  registry or search framework. Revisit if a group outgrows a 320px panel.
- **Product model:** capture → review → transform → destination. Copying,
  opening tabs, bookmarking, and exporting are always explicit user actions;
  extraction never performs them.
- **Drag-select links** follows [DRAG-LINKS-MVP.md](../DRAG-LINKS-MVP.md) as
  revised by its spikes.
- **Existing behavior:** current popup copy actions and the appearance setting
  keep working unchanged.
- **Clipboard:** Toolbox never reads the system clipboard. Any future history
  covers only values Toolbox wrote.
- **Browsers:** Toolbox ships for Chrome (`dist/`) and desktop Firefox 140+
  (`dist-firefox/`) from one bundle, following
  `.ai/skills/port-to-browser.md`. Every `chrome.*` call a tool makes must
  exist in desktop Firefox 140, or be feature-checked by the lead. Firefox for
  Android is not a target (no sidebar).

## User flows

1. From the popup, copy the current page as a URL, Markdown link, or clean URL,
   or open the side panel for more formats and a preview.
2. In the side panel, select links on the current page by dragging, review the
   source-attributed results, choose URLs or Markdown, and copy them.
3. Paste URLs to clean, deduplicate, and format them, or open them after
   reviewing the list and confirming the tab count.
4. Use local data tools (JSON, timestamps, encoding) without a selected page,
   account, or network.

## Boundaries, data, and permissions

- Extend `apps/toolbox` only. Pure logic lives in `src/lib/` with tests; extract
  a package only alongside a concrete second consumer.
- **Page access** is gesture-started `activeTab` + `scripting` in the isolated
  world, as drag-links establishes. No declarative content scripts and no
  persistent host access. An injected function returns the minimum the tool
  needs, as plain bounded data.
- **Local only.** Tools work offline, send nothing off-device, and never fetch a
  link to enrich it.
- **Permissions.** Today: `activeTab`, `storage`, `sidePanel`, and optional
  `tabs`, which the panel requests only from **Follow tabs automatically** so it
  can follow tab switches. Tools that list, search, or act on many tabs still
  need the permission brief. Wave 1b adds `scripting`. Any other permission needs a scheduled feature, an inline
  manifest rationale, and a matching code call; history- and tab-related ones go
  through the permission brief in the future-tools doc. Inspect the generated
  manifest after every build.
- **Storage.** Wave 1 tools write no storage. Drag-links stores one session
  record per window within its caps (1,000 links, 2,048-character URLs,
  300-character labels, 2 MB per record). Any persistent record needs a
  versioned schema.
- **Inputs.** Every input tool rejects input over 1,000,000 characters with a
  clear message instead of freezing the panel.
- **Transforms** are deterministic input → output functions with explicit
  options; the UI owns preview and copy/open actions.
- **Link collections** keep extraction order, source metadata, stable item
  identity, and the user's selection. URL cleanup is opt-in for extracted links.

### Output safety

- Page-derived text is untrusted: render it as text, never HTML, and cap its
  length.
- **Markdown links** escape `\`, `[`, `]`, `<`, and `>` in labels and keep URLs
  byte-exact, using the `<…>` destination form only for unbalanced parentheses
  or spaces. Reuse `formatMarkdownLink` in `lib/pageLink.ts`.
- **Multi-line Markdown** from page text (headings, quotes) also needs a shared
  text escaper that neutralizes line-leading block syntax (`#`, `>`, `-`, `1.`,
  code fences). The lead builds it in `src/lib/` before the first tool that
  emits such text.
- **CSV** quotes every cell per RFC 4180 and prefixes any cell starting with
  `=`, `+`, `-`, `@`, tab, or carriage return with `'`, so page-controlled text
  cannot run as a spreadsheet formula.

## Tool catalog

Scheduled and next tools only; everything else is in
[toolbox-future-tools.md](toolbox-future-tools.md).

| Group     | Tool                                    | Status                                      |
| --------- | --------------------------------------- | ------------------------------------------- |
| Capture   | Copy page link (URL / Markdown)         | Shipped                                     |
| Transform | URL cleaner / tracking removal          | Shipped                                     |
| Capture   | Copy page title + URL                   | Wave 0 (a panel format; popup unchanged)    |
| Transform | JSON pretty-print/minify/validate       | Wave 1, lane A                              |
| Transform | Timestamp conversion                    | Wave 1, lane B                              |
| Transform | Bulk URL conversion and deduplication   | Wave 1, lane C                              |
| Navigate  | Open multiple URLs                      | Wave 1, lane C (shares the bulk URL parser) |
| Transform | URL encode/decode; Base64 encode/decode | Wave 1, lane D                              |
| Capture   | Select links on page                    | Wave 1b (after spikes)                      |

### Next: needs a short spec

Each item joins a wave only after its spec (behavior, limits, owned paths,
acceptance) answers the requirements below. All except text cleanup depend on
Wave 1b's page-access path.

| Group     | Tool                                                                         | Spec must cover                                                                                                                                                                                                                                                             |
| --------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Capture   | Extract all links                                                            | Reuse the drag-links collection model and caps.                                                                                                                                                                                                                             |
| Capture   | Extract headings **(NEW)**                                                   | Shared Markdown text escaper; cap 500 headings and 300 characters each; visible headings only; text output.                                                                                                                                                                 |
| Capture   | Capture selection with source / copy link + quote / copy selection **(NEW)** | One tool. Selection-read spike first: the selection may be lost when focus moves to the panel. Cap 20,000 characters and report truncation. Plain-text blockquote with the shared escaper. Preview before copy; never store the quote, which may be private.                |
| Transform | Copy canonical URL **(NEW)**                                                 | `link[rel=canonical]` is page-controlled and can point at another site. HTTP(S) only, resolved against `document.baseURI`; exactly one tag or “no single canonical URL”; a different origin shows both URLs, a text warning, and requires an explicit choice.               |
| Transform | Text case/whitespace cleanup                                                 | List the exact operations. No page access needed.                                                                                                                                                                                                                           |
| Navigate  | Deep-link to selected text **(NEW)**                                         | Text-fragment URL (`#:~:text=`). Preview the link and say it includes the selected text. Percent-encode `-`, `&`, and `,`; use `textStart,textEnd` above 300 characters; handle an existing fragment; explain that dynamic pages may not match. Shares the selection spike. |
| Navigate  | Page reading time/statistics **(NEW)**                                       | Read at most 2,000,000 characters and say “at least” when capped. The injected function returns numbers only.                                                                                                                                                               |

Shared prerequisites for the Next queue, owned by the lead:

1. **Page-access path** from Wave 1b (the critical path).
2. **Selection-read spike**, which decides the selection tool and deep links.
3. **Shared Markdown text escaper.**

## Acceptance criteria

- [ ] The popup still exposes the existing direct copy actions and opens the
      workspace; multi-step tools live in the side panel.
- [ ] Every transform shows deterministic, reviewable output before a copy or
      open action.
- [ ] Opening multiple URLs shows the parsed, deduplicated list and requires
      explicit confirmation that reports the exact number of tabs.
- [ ] Link capture shows the source title and URL, supports reviewing and
      deselecting results, and never copies or opens links automatically.
- [ ] Extraction, input, and stored data have explicit bounds and useful
      feedback when content is skipped or unavailable.
- [ ] Each new permission has an inline manifest rationale and a matching code
      call; no broad host access is added.
- [ ] The palette shows only non-empty groups and no tool from the future-tools
      doc.

## Verification

- `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm format:check`
- `pnpm --filter toolbox build`, then inspect `apps/toolbox/dist/manifest.json`
  and `dist-firefox/manifest.json` for MV3 validity and least-privilege
  permissions, and run `pnpm dlx addons-linter apps/toolbox/dist-firefox`.
- Manually load the production builds in Chrome and Firefox and verify popup and side-panel
  flows, copy and open confirmations, extraction limits, and API-dependent
  behavior.

## Risks and open questions

- **Manual verification bottleneck.** Agents cannot load Chrome, so the lead's
  manual production-build check is sequential.
- **Drag-links spikes** ran on 2026-12-06; DRAG-LINKS-MVP.md records the
  results and the revised contract (release revalidation instead of
  cancel-on-mutation, geometry measured at pointer-down). Its remaining
  unverified items are Wave 1b manual checks.
- **CRXJS beta** (resolved by spike 3): its dynamic-script output is unusable
  for the picker (IIFE fails the build; the loader exposes web-accessible
  resources to every site). The picker is injected as a self-contained function
  with its own geometry copy; `src/lib/linkSelection.ts` holds the tested copy.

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

### Wave 0: lead only, sequential

- [x] Commit these docs before creating any worktree; worktrees do not contain
      untracked files.
- [x] Reconcile the docs. Rename UI-DESIGN's “Phase 1–4” to “Design stage A–D”
      so they do not collide with this roadmap's phases. Mark its registry,
      options-page, and context-menu sections as superseded by this roadmap.
      Record that the popup gains exactly one new row, **Select links**
      (DRAG-LINKS-MVP), and otherwise keeps its three copy buttons.
- [x] Fix Markdown escaping: escape `\`, `<`, and `>` in labels; use `<…>`
      destinations for URLs with unbalanced parentheses or spaces
      (`lib/pageLink.ts`, with tests).
- [x] Give the side panel its own entry: `src/sidepanel/main.tsx` and
      `src/sidepanel/PanelApp.tsx`. The popup keeps `src/popup/App.tsx` with its
      current behavior and nothing panel-specific.
- [x] Add grouped palette navigation in `src/sidepanel/tools.ts`: a static,
      hand-written array of `{ id, group, label, description, View }`. Show
      group tabs for non-empty groups, then the tools in the selected group.
      Every tool view stays mounted and is hidden with the `hidden` attribute
      when inactive, so switching never discards its state. No search or
      dynamic discovery.
- [x] Add shared components in `src/components/`, which only the lead edits:
  - `InputArea({ label, value, onChange })` enforces the 1,000,000-character
    input cap and shows the rejection message.
  - `OutputPreview({ label, value })` shows exact output as text, never HTML.
  - `CopyButton({ text, label, disabled })` copies on a direct gesture and
    reports success only after the clipboard promise resolves; failure stays
    retryable.
  - `StatusMessage({ tone, children })` uses `role="status"`, or `role="alert"`
    for errors.
- [x] Split styles into `src/styles/tokens.css` and `src/styles/controls.css`.
      Tool-specific CSS lives in `src/tools/<id>/<id>.css`.
- [x] Move the existing tools into `src/tools/copy-page/` and
      `src/tools/clean-url/` as reference examples for the lanes. Add a
      **Title + URL** format to Copy page link (normalized title, newline, URL).
- [x] Confirm the Wave 1 conventions in the lane file: no storage writes, no new
      dependencies, no edits outside owned paths.
- [x] Panel tab following: optional `tabs` permission behind **Follow tabs
      automatically** in the page card, plus **Stop following**
      (`src/platform/tabAccess.ts`).
- [x] Firefox port: `scripts/firefox-dist.mjs` writes `dist-firefox/`, and
      **Open workspace** opens the Firefox sidebar
      (`src/platform/openWorkspace.ts`). Added
      `.ai/skills/port-to-browser.md`.
- [ ] Validate: `pnpm typecheck`, `pnpm lint`, `pnpm test`,
      `pnpm format:check`, `pnpm --filter toolbox build`; inspect
      `dist/manifest.json` (only optional `tabs` added) and
      `dist-firefox/manifest.json`; run
      `pnpm dlx addons-linter apps/toolbox/dist-firefox`; manually check both
      surfaces in Chrome and Firefox. Commit, then create worktrees.

### Drag-links spikes (alongside Wave 0)

- [x] Run the five feasibility spikes in
      [DRAG-LINKS-MVP.md](../DRAG-LINKS-MVP.md): mutation policy, focus
      handoff, injected-code sharing, storage budget, Firefox parity.
- [x] Record results in DRAG-LINKS-MVP.md and revise its contract before Wave 1b.

### Wave 1: four parallel lanes

| Lane | Tool(s)                            | Group               | Owns                                                                                                                            |
| ---- | ---------------------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| A    | JSON formatter/validator           | Transform           | `src/tools/json/**`, `src/lib/json.ts`, `src/lib/json.test.ts`                                                                  |
| B    | Timestamp converter                | Transform           | `src/tools/timestamp/**`, `src/lib/timestamp.ts`, `src/lib/timestamp.test.ts`                                                   |
| C    | Bulk URLs, then Open multiple URLs | Transform, Navigate | `src/tools/bulk-urls/**`, `src/tools/open-urls/**`, `src/lib/urlList.ts`, `src/lib/urlList.test.ts`, `src/platform/openTabs.ts` |
| D    | URL and Base64 encode/decode       | Transform           | `src/tools/encode/**`, `src/lib/encoding.ts`, `src/lib/encoding.test.ts`                                                        |

- [ ] Every lane runs from its own worktree on the committed Wave 0 base.
- [ ] No lane edits `src/sidepanel/**`, `src/popup/**`, `src/components/**`,
      `src/styles/**`, the reference tools, existing `src/lib/` files,
      `manifest.config.ts`, `package.json`, `pnpm-lock.yaml`, root config, or
      another lane's paths. Interface problems go to the lead.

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
- [ ] Run the full validation, including
      `pnpm dlx addons-linter apps/toolbox/dist-firefox`. In both
      `dist/manifest.json` and `dist-firefox/manifest.json`, the only new
      permission is `scripting`, from Wave 1b, and neither has
      `web_accessible_resources`.
- [ ] Manually check every tool in the Chrome and Firefox production builds:
      both themes, 320px panel width, keyboard use, exact clipboard output, the
      open-tabs confirmation count, and drag-links' manual checklist.
- [ ] Run `.ai/skills/adversarial-review.md` against the integrated diff and
      classify each finding as fixed, accepted, or rejected.

### After Wave 1

Pick the next wave from the **Next** table once the shared prerequisites exist.
Reopen anything in [toolbox-future-tools.md](toolbox-future-tools.md) only with
a spec that answers its listed risks.
