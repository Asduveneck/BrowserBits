# Toolbox

Copy the current page URL or a Markdown link, with a small options UI for each format.

Run `pnpm --filter toolbox build` from the repository root, then load
`apps/toolbox/dist/` in Chrome via chrome://extensions → Developer mode →
Load unpacked. Open an HTTP(S) page and click the Toolbox toolbar action.

The React popup follows Playground's Vite/CRXJS build structure and reuses
`@browserbits/ui` Button. A small background service worker opens the popup for the named keyboard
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

Each format has its own **Remove known tracking parameters** checkbox, off by
default. Choices apply while the popup is open and reset when it closes.

Cleanup removes case-insensitive `utm_*` parameters and these known click/email
tracking IDs: `gclid`, `dclid`, `gbraid`, `wbraid`, `fbclid`, `msclkid`,
`ttclid`, `twclid`, `yclid`, `mc_cid`, and `mc_eid`. Other parameters,
their original encoding and order, and the fragment are preserved. Generic
parameters such as `id` and `ref` are kept because they may affect page behavior.
This handles known URL tracking parameters; it cannot identify all tracking.

## Permissions

`activeTab` allows `chrome.tabs.query` to read the active tab's title and URL
after the user opens the toolbar popup. No `tabs` permission or host permissions
are required. Clipboard writes use `navigator.clipboard.writeText` directly from
copy-button gestures in the extension popup; no `clipboardWrite` permission is
requested.

Formatting, active-tab mapping, and clipboard adapters are tested with the root
Vitest suite. Browser loading and clipboard integration should also be checked
with the production build in Chrome.

Additional formats and collecting page links are deferred.
