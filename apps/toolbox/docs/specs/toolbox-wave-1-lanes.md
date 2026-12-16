# Toolbox Wave 1 lanes

Status: active — checked against Wave 0 and the Firefox port at `49eb1a8`  
Apps: Toolbox  
Packages: none  
Parent: [toolbox-roadmap.md](toolbox-roadmap.md)

One-off lane briefs for the Wave 1 swarm. Follow
`.ai/skills/agent-swarm.md` for worktrees, model routing, commits, and review.
The lead owns this file: if Wave 0 changed a component name or path, the lead
updates the briefs before spawning lanes. Workers report conflicts instead of
editing this file.

## Shared contract (from Wave 0)

Paths are relative to `apps/toolbox/`.

- A tool is `src/tools/<id>/<Name>Tool.tsx` exporting a named component. The
  panel renders every tool as `View: ComponentType<ToolProps>` and passes
  `current` (the active tab). Wave 1 tools do not use the page, so declare the
  component with no parameters (`export function JsonTool()`); that is
  assignable to `ComponentType<ToolProps>`. The lead adds it to
  `src/sidepanel/tools.ts` during integration. The panel renders the tool's
  heading and description from that entry, so the component renders only its
  controls and output. Every tool stays mounted while hidden, so its state
  survives switching tools.
- Use the shared components; do not copy or restyle them:
  `InputArea` (enforces the 1,000,000-character cap), `OutputPreview`,
  `CopyButton`, `StatusMessage`, all from `src/components/`:
  - `InputArea({ label, value, onChange })`: a labeled textarea; `onChange`
    receives the new string. It checks only what the user types or pastes: a
    tool that sets its input in code (such as a Swap button) must check the
    new value with `inputLengthError` from `src/lib/inputLimit.ts` first.
  - `OutputPreview({ label, value })`: exact text, whitespace preserved.
  - `CopyButton({ text, label, disabled? })`: a full-width primary button with
    its own success and failure feedback.
  - `StatusMessage({ tone, children })`: `tone` is `'info'`, `'success'`, or
    `'error'`; errors use `role="alert"`.
- Testable logic lives in `src/lib/<module>.ts` with co-located
  `*.test.ts`. The Vitest environment is Node; do not add DOM test tooling.
- Tool CSS lives in `src/tools/<id>/<id>.css`, prefixes its classes with the
  tool id, and takes every color from the custom properties in
  `src/styles/tokens.css` (no literal colors). The tokens are `--bg`, `--text`,
  `--muted`, `--border`, `--surface`, `--hover`, `--button`, `--button-text`,
  and `--error`; there is no success or focus token (success text uses
  `StatusMessage`, focus rings come from `controls.css`). Spacing uses
  4/8/12/16/24px literals. It must work in both themes at 320px width. Shared
  controls (headings, `fieldset`/`legend`, `.radio-row`, `.hint`, `.eyebrow`,
  `.primary`, `.input-area`, `.output-preview`) are already styled in
  `src/styles/controls.css`; `<dialog>` and secondary buttons are not.
- No storage writes, no new dependencies, no new permissions, no network.
- Toolbox ships for Chrome and desktop Firefox 140+ from one bundle. In
  Firefox the panel is the sidebar, so every tool also runs there. Any
  `chrome.*` call must exist in Firefox 140 (check MDN's compatibility table);
  if it does not, report it to the lead instead of adding a browser check. Use
  the promise form of `chrome.*` calls, as `src/lib/currentPage.ts` does; both
  browsers support it in MV3. Web platform features (`JSON.parse` source text,
  `Intl`, `<dialog>`) must also exist in Firefox 140 and Chrome 127. The build
  writes `dist-firefox/` too; it must succeed, and neither generated manifest
  may change.
- Output renders as text, never HTML. Every copy or open action is an explicit
  button press; nothing happens on input alone.
- Markdown output reuses `formatMarkdownLink` from `src/lib/pageLink.ts`.

## Common prompt preamble

Every lane prompt below starts with this text:

```text
Read AGENTS.md, apps/toolbox/docs/UI-DESIGN.md (current surface contract and
visual rules), apps/toolbox/docs/specs/toolbox-roadmap.md, and the "Shared
contract" section of apps/toolbox/docs/specs/toolbox-wave-1-lanes.md. Use
src/tools/clean-url/ as the reference example for a tool.

Do not edit: src/sidepanel/**, src/popup/**, src/components/**, src/styles/**,
src/background/**, src/dom/**, scripts/**, src/platform/tabAccess.ts,
src/platform/openWorkspace.ts, src/tools/copy-page/**, src/tools/clean-url/**,
existing src/lib/ files, manifest.config.ts, package.json, pnpm-lock.yaml, any
root config, docs, or another lane's paths. Edit only the paths your lane owns.
If the shared contract does not fit your tool, stop and report it to the lead
instead of working around it.

Do not register your tool in the panel; the lead does that during integration.
Do not commit unless the lead says so. Do not bump versions.

Verification: pnpm typecheck, pnpm lint, pnpm test, pnpm format:check,
pnpm --filter toolbox build (it writes dist/ for Chrome and dist-firefox/ for
Firefox). Confirm neither generated manifest.json changed. You cannot load
Chrome or Firefox: list the manual checks you could not perform in each.

Report: summary, changed paths, verification results, unverified browser
checks, risks, and open questions.
```

## Lane A — JSON formatter/validator

Group: Transform. Role: builder.  
Owns: `src/tools/json/**`, `src/lib/json.ts`, `src/lib/json.test.ts`.

**Behavior**

- Paste JSON into `InputArea`. Choose **2 spaces**, **4 spaces**, or **Minify**.
- Valid input shows the formatted output in `OutputPreview` and a Copy button.
- Invalid input shows the parser's message and, when the engine reports a
  position, the line and column. No output and no Copy button.
- Empty input shows a neutral prompt, not an error.
- Number literals are reproduced exactly. `12345678901234567890` and `1.0e3`
  must not become `12345678901234567000` and `1000`. Chrome 114+, Firefox
  135+, and Node 22 support `JSON.parse` reviver source text
  (`context.source`) with `JSON.rawJSON`, so both Toolbox floors (Chrome 127,
  Firefox 140) have it. A token-based re-indenter is also acceptable. Declare
  any missing TypeScript types locally in `lib/json.ts`.
- Duplicate keys: report how your implementation handles them (`JSON.parse`
  keeps the last one). A warning is welcome but not required.

**API:** `formatJson(input: string, style: 2 | 4 | 'minify')` returns
`{ ok: true; output: string } | { ok: false; message: string; line?: number; column?: number }`.

**Acceptance (unit-tested):** valid objects and arrays at each style; nested
empty `{}` and `[]`; Unicode and escaped strings unchanged; exact large integers
and exponents; trailing comma, single quotes, and truncated input fail with a
location; whitespace-only input is empty, not an error.

## Lane B — Timestamp converter

Group: Transform. Role: builder.  
Owns: `src/tools/timestamp/**`, `src/lib/timestamp.ts`, `src/lib/timestamp.test.ts`.

**Behavior**

- One input accepts a Unix timestamp (optionally negative, integer or decimal)
  or an ISO 8601 date-time. A **Now** button fills the current time.
- Numbers with an absolute value below 100,000,000,000 are treated as seconds;
  larger ones as milliseconds. Show which was assumed, with a toggle to
  override it.
- Do not parse other date formats: `Date.parse` behavior for non-ISO strings is
  implementation-defined. Reject them with an example of accepted input.
- An ISO value with no `Z` or offset (including date-only) is read as local
  time by default. Show a **Local time (zone) / UTC** choice whenever the input
  has no zone. Fractions finer than milliseconds are truncated.
- A local time skipped by a clock change (spring forward) is read with the
  offset from before the change, so 02:30 becomes 03:30, as JavaScript's
  `Date` does. A local time that happens twice (fall back) is read as the
  earlier instant. Show a note in either case.
- Output rows, each with its own Copy button: ISO 8601 UTC, local date-time
  with the time zone name (`Intl.DateTimeFormat`), Unix seconds, Unix
  milliseconds, and a relative description (“3 days ago”, via
  `Intl.RelativeTimeFormat`).
- Values outside JavaScript's date range (±8.64e15 ms) show an error.

**API:** pure functions that take an explicit `now` and time zone so tests are
deterministic. Never read the clock or the system zone inside `lib/`.

**Acceptance (unit-tested):** seconds and milliseconds detection at the
boundary; override; negative and decimal values; ISO with `Z`, with an offset,
and date-only; zone-less input read as local and as UTC; skipped and repeated
local times; invalid strings; out-of-range values; relative text for past and
future.

## Lane C — Bulk URLs, then Open multiple URLs

Groups: Transform (Bulk URLs) and Navigate (Open multiple URLs). Role: builder.  
Owns: `src/tools/bulk-urls/**`, `src/tools/open-urls/**`, `src/lib/urlList.ts`,
`src/lib/urlList.test.ts`, `src/platform/openTabs.ts`.

Build Bulk URLs first; Open multiple reuses its parser.

**Parsing (`lib/urlList.ts`)**

- Split input on whitespace. A Markdown link `[label](url)` or autolink `<url>`
  contributes its URL. Commas are not separators, because URLs may contain them.
- Accept only `http:` and `https:` URLs that `new URL()` parses. Do not guess
  schemes for bare domains such as `example.com`: list them as invalid with the
  hint “add https://”.
- The deduplication key is the WHATWG-normalized `href` (lowercased host,
  default port removed). Fragments and query strings distinguish URLs. Keep the
  first occurrence, in input order.
- An optional **Remove tracking parameters** step reuses
  `removeTrackingParameters` from `src/lib/tracking.ts` before deduplication.
- Parse at most 5,000 items; report anything beyond that as skipped.
- Return valid URLs plus counts: duplicates removed, invalid (with the original
  tokens), skipped.

**Bulk URLs tool:** output as one URL per line or a Markdown list
(`- <url>`, using the angle form). Show the counts and invalid tokens. Copy button.

**Open multiple URLs tool**

- Same input and parser, always deduplicated. (UI-DESIGN's preserved duplicate
  occurrences belong to the later link-extraction workspace, not this tool.)
  Show the list that will open.
- The button reads **Open N tabs**. It opens a native `<dialog>` with
  `showModal()`: “Open N tabs in a new window?” with Cancel and an explicit
  confirm label. The count matches exactly what will open. Escape and Cancel
  open nothing. Style the dialog and its `::backdrop` in `open-urls.css` with
  tokens only (for example, a `--bg` dialog with a `--border` outline and a
  translucent backdrop via `color-mix()` on a token).
- Allow at most 50 tabs; above that, disable the button and say why.
- `src/platform/openTabs.ts` calls `chrome.windows.create({ url: urls })` and
  returns its promise. This needs no permission in either browser (Firefox
  supports a URL array; it rejects privileged schemes, which the parser
  already excludes); neither generated manifest may change. Report failures
  and keep the input.

**Acceptance (unit-tested):** mixed separators; Markdown and autolink
extraction; invalid schemes (`javascript:`, `chrome:`, `file:`) rejected; bare
domains reported; normalization-based duplicates (`HTTPS://Example.com:443/a`
and `https://example.com/a`); fragment-distinct URLs kept; order kept; tracking
removal before deduplication; the 5,000 cap. Mock `chrome.windows.create` with
`vi.stubGlobal` only if you test `openTabs.ts`.

## Lane D — URL and Base64 encode/decode

Group: Transform. Role: builder.  
Owns: `src/tools/encode/**`, `src/lib/encoding.ts`, `src/lib/encoding.test.ts`.

**Behavior**

- Choose **URL component** or **Base64**, then **Encode** or **Decode**.
- URL component uses `encodeURIComponent` and `decodeURIComponent`. Malformed
  percent sequences show an error, not an exception.
- Base64 encodes UTF-8 bytes (`TextEncoder`), not UTF-16 code units, so
  non-Latin text works. An option selects the URL-safe alphabet (`-`, `_`, no
  padding).
- Base64 decode accepts either alphabet, ignores whitespace, and tolerates
  missing padding. Invalid characters, or bytes that are not valid UTF-8
  (`TextDecoder` with `fatal: true`), show an error.
- Output goes to `OutputPreview` with a Copy button and a **Swap** button that
  moves output to input and flips the direction.

**API:** functions returning `{ ok: true; output } | { ok: false; message }`.

**Acceptance (unit-tested):** round-trips for ASCII, emoji, CJK, and empty
input; the URL-safe alphabet; missing padding; embedded whitespace; invalid
Base64 characters; invalid UTF-8; malformed `%` sequences; reserved characters
(`&`, `=`, `?`, `/`, space).

## Integration notes for the lead

- Merge order: A, B, D, C, then Wave 1b (drag-links). Lane C is last among
  the tools because it is the only one calling a Chrome API.
- After each merge, add the `tools.ts` entry and run the full validation.
- Manual checks per tool: both themes, 320px width, keyboard-only use, exact
  clipboard output, and the 1,000,000-character rejection. For lane C, also
  check the confirmation count and that Cancel opens nothing.
- Confirm `dist/manifest.json` and `dist-firefox/manifest.json` are unchanged
  until Wave 1b adds `scripting`, and that
  `pnpm dlx addons-linter apps/toolbox/dist-firefox` reports no errors and only
  the warnings accepted in the Toolbox README.
- Lane branches are `toolbox/wave1-<lane>-<id>` from `toolbox/mvp`, in
  worktrees in a sibling directory outside the repo (`../BrowserBits-wave1/`),
  so root lint and format runs do not scan them.
