# Skill: Review a Chrome extension manifest

Use this procedure to audit a `manifest.config.ts` (or a built `manifest.json`)
for correctness, minimal permissions, and MV3 compliance.

---

## Checklist

### Format and version

- [ ] `manifest_version` is `3` (not `2`).
- [ ] `name`, `version`, and `description` are present and meaningful.
- [ ] `version` follows semver (`major.minor.patch`).

### Permissions

- [ ] Every entry in `permissions` is actually used by the extension code.
      Search for the corresponding `chrome.*` API call and confirm it exists.
- [ ] `host_permissions` is as narrow as possible.
  - Prefer specific origins over `<all_urls>`.
  - If the extension runs on all URLs, document why in a code comment.
- [ ] No deprecated V2-only permissions (e.g. `background`, `tabs` if only
      `activeTab` is needed).

### Background

- [ ] Uses `service_worker`, not `scripts` (V2 style). Exception: a derived
      Firefox manifest uses `scripts` (an MV3 event page); see
      `port-to-browser.md`.
- [ ] `"type": "module"` is set if the service worker uses ESM imports.
- [ ] The service worker does not rely on persistent in-memory state — it can
      be terminated at any time.

### Content scripts

- [ ] `matches` patterns are as specific as practical.
- [ ] `run_at` is set appropriately (`document_idle` is the default and usually correct).
- [ ] Content scripts do not access page JavaScript variables (they run in an isolated world).

### Action (popup)

- [ ] `default_popup` points to the correct HTML file.
- [ ] `default_title` is set for accessibility.

### Icons (if present)

- [ ] All referenced icon files exist in the source tree.

### After reviewing

- Run `pnpm --filter <extension> build` and inspect `dist/manifest.json` to
  confirm the final manifest matches expectations.
