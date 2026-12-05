# Toolbox

Copy the current page URL or a Markdown link in a compact popup or persistent side panel.
The popup is a lightweight launcher: **Copy URL**, **Copy Markdown**, and
**Copy clean URL** act immediately. **Open workspace** opens the side panel for
format choices, tracking cleanup, full page details, and an exact copy preview.
The side panel groups its tools: pick a group tab (**Capture**, **Transform**),
then a tool such as **Copy page link** or **Clean URL**. Switching keeps each
tool's choices.
The header
settings button offers **Day**, **Night**, and **System** appearance; the choice
is saved and synchronized between Toolbox windows. System follows the device theme.

Run `pnpm --filter toolbox build` from the repository root. It writes
`apps/toolbox/dist/` for Chrome and `apps/toolbox/dist-firefox/` for Firefox.
In Chrome, load `dist/` via chrome://extensions → Developer mode → Load
unpacked. In Firefox, open `about:debugging` → This Firefox → Load Temporary
Add-on and choose `dist-firefox/manifest.json`. Open an HTTP(S) page and click
the Toolbox toolbar action.

## Firefox

Toolbox supports **desktop** Firefox 140 and later from the same bundle.
Firefox for Android is not supported: Android has no sidebar, and the manifest
omits `gecko_android`, so addons.mozilla.org lists Toolbox for desktop only.
`scripts/firefox-dist.mjs` runs after the build: it copies `dist/` and derives
the Firefox manifest from the generated Chrome one. The background worker
becomes an event page, the side panel becomes the Firefox sidebar
(`sidebar_action`, not opened at install), `sidePanel` and
`minimum_chrome_version` are dropped, and it adds a Gecko ID and a
data-collection declaration (`none`). Firefox 140 is the floor because that
declaration needs it. **Open workspace** opens the sidebar with
`browser.sidebarAction.open()` (`src/platform/openWorkspace.ts`). Everything
else uses the same `chrome.*` calls in both browsers.

`pnpm dlx addons-linter apps/toolbox/dist-firefox` reports no errors and four
accepted warnings:

- `sidePanel.open` is unsupported: `openWorkspace` calls it only when
  `chrome.sidePanel` exists, and otherwise opens the sidebar.
- Two unsafe `innerHTML` assignments: React DOM's internal helper for
  `dangerouslySetInnerHTML`, which Toolbox source never uses. Focus Flow's
  build has the same two.
- The data-collection key needs Firefox for Android 142: this applies only if
  Android support is declared, and Toolbox is desktop-only.

Review the list again if the linter output changes.

The popup (`src/popup/`) and side panel (`src/sidepanel/`) are separate React
entries that share URL/clipboard operations, components (`src/components/`), and
styles (`src/styles/`), with a compact launcher in the popup and detailed
controls in the panel. Each panel tool lives in `src/tools/<id>/`. They
follow Playground's Vite/CRXJS build structure. A small background service worker opens the popup for the named keyboard
command. There is no content script.

- **Copy URL** by default preserves the current URL exactly, including parameters and fragment.
- **Copy Markdown** trims and collapses title whitespace, escapes square brackets,
  and uses the URL hostname when the title is absent or blank.
- Internal, extension, file, and missing/invalid URLs show an unavailable message.
- Successful writes show “Copied ✓” for two seconds; failures show a retry message.

## Keyboard shortcut

Requires Chrome 127 or newer. In `chrome://extensions/shortcuts`, assign a key
combination to **copy-link** to open the current-page copy popup. No default
combination is assigned. Choose Copy URL or Copy Markdown in the popup.

Chrome also shows its built-in **Activate the extension** row. That label is
controlled by Chrome and cannot be renamed by an extension; `copy-link` is a
separate named command that opens the same popup.

## Copy options

In the side panel, **Copy page link** offers URL-only, Markdown, and **Title + URL**
(normalized title, a newline, then the URL) formats, with an optional
**Remove tracking parameters** checkbox (off by default). **Clean URL** always
applies cleanup. A preview shows the exact output before copying. Format and
cleanup choices apply while the surface is open; appearance is persisted.

Cleanup removes case-insensitive `utm_*` parameters and these known click/email
tracking IDs: `gclid`, `dclid`, `gbraid`, `wbraid`, `fbclid`, `msclkid`,
`ttclid`, `twclid`, `yclid`, `mc_cid`, and `mc_eid`. Other parameters,
their original encoding and order, and the fragment are preserved. Generic
parameters such as `id` and `ref` are kept because they may affect page behavior.
This handles known URL tracking parameters; it cannot identify all tracking.

## Permissions

`activeTab` allows `chrome.tabs.query` to read the active tab's title and URL
after the user opens the toolbar popup. No host permissions are required. Clipboard writes use `navigator.clipboard.writeText` directly from
copy-button gestures in the extension popup; no `clipboardWrite` permission is
requested.

`storage` persists the appearance preference via `chrome.storage.local`.
`sidePanel` opens the persistent panel from **Open workspace** in the popup
(Chrome only; Firefox's sidebar needs no permission).

`tabs` is optional and never requested at install. The panel re-reads the
active tab when you switch tabs, but `activeTab` access covers only tabs where
you opened the toolbar popup. On any other tab, the panel offers **Follow tabs
automatically**, which requests `tabs` with `chrome.permissions.request`. Your
browser then warns that Toolbox can read your browsing history. Toolbox reads
only the active tab's title and URL, and nothing leaves the device. **Stop
following** removes the permission with `chrome.permissions.remove`. If you
decline, open the popup on each tab as before. No persistent host access is
requested.

Formatting, active-tab mapping, and clipboard adapters are tested with the root
Vitest suite. Browser loading and clipboard integration should also be checked
with the production builds in Chrome and Firefox.

Collecting page links is planned; see the roadmap in `docs/specs/`.

See [UI-DESIGN.md](docs/UI-DESIGN.md) for the current surface contract and
separately identified future ideas. Keep new review controls in the side panel;
keep the popup focused on direct actions.
