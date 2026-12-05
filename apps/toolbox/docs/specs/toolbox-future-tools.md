# Toolbox future tools

Status: parking lot  
Apps: Toolbox  
Parent: [toolbox-roadmap.md](toolbox-roadmap.md)

Tools that are on hold, blocked, rejected, paused, or later. Nothing here is
scheduled, and agents must not build or scaffold it. To reopen an item, write a
short spec that answers every risk listed for it, then move it into the
roadmap's **Next** table.

Default stance for everything here: page content is untrusted, page reads are
gesture-started and minimal, nothing local is sent over the network, and
anything stored persistently is opt-in, bounded, and free of sensitive-looking
values. The roadmap's **Boundaries** and **Output safety** rules also apply.

## Saved items: design one model first

These ideas all persist user data. Building them separately would create
several stores with separate quotas, retention rules, and sensitive-data
handling. They stay on hold until one versioned `chrome.storage.local` schema
exists, with a 10 MB quota budget, export, per-item delete, the sensitive-value
filter below, and a warning that uninstalling Toolbox deletes saved items.

| Idea                                                 | Risk                                                                                                                                                 | Requirement when reopened                                                                                                                                       |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clipboard history with pins                          | Copied URLs often carry tokens. Pins persist.                                                                                                        | Follow the [clipboard history policy](#clipboard-history-policy).                                                                                               |
| Quick clipping **(NEW)**                             | Persistent storage of arbitrary page content. Unspecified: what is clipped and where it is kept.                                                     | Define the clip; store plain text only; bounded.                                                                                                                |
| Local notes; page-specific notes **(NEW)**           | Unencrypted storage; uninstall deletes them. Page notes keyed by URL form a browsing record. Showing “note exists” on every page needs broad access. | Export before launch; plain-text rendering (no Markdown or HTML); quota handling; lookup only when the user opens Toolbox; keys stripped of query and fragment. |
| Lightweight bookmark; “remember this page” **(NEW)** | Duplicates browser bookmarks and clipboard pins; persistent URLs may carry tokens.                                                                   | Merge into the saved-items model, or drop in favor of pins.                                                                                                     |
| Bookmark selection + location **(NEW)**              | Needs optional `bookmarks` or persistent page text plus URLs.                                                                                        | Saved-items model and a permission decision.                                                                                                                    |
| Scroll marker; saved scroll position **(NEW)**       | Stores where the user was on which page, which works like browsing history. Positions break when layout changes.                                     | Feasibility spike. Prefer text-fragment deep links (roadmap Next), which need no storage.                                                                       |
| Snippets/templates                                   | Unspecified template semantics.                                                                                                                      | Define variables and escaping; saved-items model.                                                                                                               |

### Clipboard history policy

Decided; applies when clipboard history is built.

- **Off by default.** Enabling it is an explicit setting. Toolbox records only
  values it wrote itself, with a timestamp and format/source metadata, and never
  reads the system clipboard.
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
  keep something, so they are stored in `chrome.storage.local`, survive
  restarts, and do not expire. They are removed only by unpin/delete.
  Sensitive-looking values are never saved, so they can never be pinned. Show
  that pinned items stay on this device until removed.

## Browser recovery: blocked on a permission brief

Write one permission/privacy brief before any of these. The side panel
already requests optional `tabs` from **Follow tabs automatically**
(`src/platform/tabAccess.ts`). The brief must decide whether these tools reuse
that grant or ask separately, because one grant reaches every tab's title and
URL. It must cover:

- Disabled by default. Permissions are requested through
  `optional_permissions` after an explicit enable action; adding required
  permissions in an update disables the extension until the user re-approves.
  Verify Chrome's enable-time request behavior first.
- The exact permissions: open-tab titles and URLs need `tabs`; recently closed
  tabs need `sessions`; history search needs `history`; grouping needs
  `tabGroups`. Each adds an install warning about browsing history.
- Retention and restore UX. Persistent tab/session records need a versioned
  schema, an explicit save/restore action, and behavior for closed or
  unavailable tabs.
- Whether this logic serves a future **Task Dock** app. Extract a package only
  when both have concrete, compatible needs.

| Idea                                                 | Permissions           | Notes                                        |
| ---------------------------------------------------- | --------------------- | -------------------------------------------- |
| Search open tabs                                     | `tabs`                |                                              |
| Search history and recently closed tabs              | `history`, `sessions` |                                              |
| Deduplicate tabs                                     | `tabs`                |                                              |
| Copy tab URLs as a formatted list                    | `tabs`                |                                              |
| Save/restore tab sessions or groups; sort/group tabs | `tabs`, `tabGroups`   | Needs the versioned session record.          |
| Reopen closed context **(NEW)**                      | `sessions`, `tabs`    | Also unspecified: define “context”.          |
| Find original/source page for a link                 | `history`             | Unspecified provenance and search semantics. |
| Recover link collections from history                | `history`             | Unspecified.                                 |

## On hold: needs a library

Held by decision. Reopen with a dependency choice (size, maintenance, license).

- **QR generator.** Also define the input (current URL or any text) and the
  roughly 2.9 KB QR capacity limit.
- **YAML/CSV conversion.**
- **Copy selected text as Markdown/HTML.** Needs HTML-to-Markdown conversion and
  sanitization, plus the selection adapter.

## On hold: unspecified

Reopen with a concrete list of behaviors.

- **URL formatter “improvements”.** No improvements are named.
- **Text transforms beyond case/whitespace cleanup.**
- **Extract images, emails, or tables.**
- **HTML table to Markdown/CSV.** The CSV escaping rule applies.
- **Copy code blocks without line numbers.** Depends on per-site heuristics; an
  in-page button would need persistent content scripts, which are not allowed.
- **Remove formatting (NEW).** Panel inputs already paste as plain text. If
  built, it works only on text pasted into a panel input; Toolbox never reads
  the system clipboard.

## Waiting on another feature

- **JSON/CSV export of link collections.** Waits until the link collection
  contract has settled after drag-links and Extract all links. CSV follows the
  roadmap's escaping rule.

## Rejected

- **Link preview (NEW).** Fetching a link from the extension sends the user's
  cookies, can trigger side effects on GET links (logout, unsubscribe,
  one-time tokens), reaches intranet hosts, and needs broad host permissions.
  A network-free alternative would be a **link inspector** showing the decoded
  host, punycode/IDN lookalikes, and redirect-wrapper targets (`?url=`, `?q=`);
  it would need its own spec.

## Paused and later

- **Transfer (paused).** Send the current tab, selected links/text, or a
  collection to a phone; receive text, links, photos, or files; a temporary
  paired-device clipboard; expiring one-time sessions. Requires a server/relay,
  which this repo does not add for now, plus a threat model and service design
  covering pairing, authorization, encryption in transit, expiration, payload
  limits, revocation, file/photo handling, and operating cost. No UI
  exploration until then.
- **Automate (later).** Keyboard shortcuts, searchable command actions, custom
  search shortcuts/transformations, context-menu actions, and replay of Toolbox
  action sequences. Context-menu copy needs `contextMenus`, `offscreen`, and
  `clipboardWrite` (see UI-DESIGN's superseded context-menu section). Handle
  shortcut conflicts when shortcuts become configurable. Action replay comes
  last because it composes and persists other tools.
- **Paused ideas.** Full-page screenshot/capture, screenshot + URL, and
  downloaded-file renaming (cleanup, prefix, suffix). Reopen only with a
  concrete product and feasibility proposal.
