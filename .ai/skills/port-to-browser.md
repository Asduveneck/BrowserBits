# Skill: Port an app to another browser

Use this procedure when an app in `apps/` should also ship for a browser other
than Chrome. Focus Flow and Toolbox were ported to Firefox this way; their
`scripts/firefox-dist.mjs` files are the reference implementations.

---

## Principles

- **One bundle, one source tree.** Build once for Chrome into `dist/`, then derive
  `dist-<browser>/` (for example `dist-firefox/`) by copying `dist/` and writing
  that browser's manifest. Do not add a second Vite config or build.
- **Differences live in two places only:** the postbuild manifest script, and
  feature checks at the call site or in one small adapter in the app's
  `src/platform/`. No cross-browser wrapper library or polyfill.
- **Port only an app the user asked to port.** Record it in the AGENTS.md
  "Browser portability" section.

## Steps

1. **Inventory browser API use.**

   ```bash
   grep -rhoE "chrome\.[a-zA-Z]+(\.[a-zA-Z]+)?" apps/<app>/src | sort | uniq -c
   ```

   Check each API, every manifest key, and each permission against MDN's
   browser compatibility tables. List the gaps, and the options each call
   passes: Firefox rejects unknown options instead of ignoring them.

2. **Choose the minimum version.** Pick the oldest version that supports every
   API and manifest key you use, and write the reason next to it in the script
   (for example "data_collection_permissions needs 140"). For Firefox, also
   decide on Android: AMO lists an add-on for Android only if the manifest has
   `gecko_android`. Omit that key for a desktop-only port and say "desktop" in
   the docs. Add it, with its own `strict_min_version`, only after testing
   on Android.

3. **Write `apps/<app>/scripts/<browser>-dist.mjs`** and run it from a
   `postbuild` script in `package.json`. Read the generated `dist/manifest.json`
   (CRXJS apps) or the static `public/manifest.json` (Focus Flow).
   Then transform it, copy `dist/` without Chrome-only files (`.vite/`,
   offscreen pages), and write the manifest.

4. **Fix code gaps with feature checks**, for example
   `if (chrome.sidePanel) … else browser.sidebarAction.open()`. Declare the
   minimal type for a browser-only API locally, because `@types/chrome` does not
   describe it. Keep APIs that need a user gesture synchronous in the click
   handler, before any `await`: Firefox enforces this more strictly.

5. **Validate.**
   - Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm format:check`, and
     `pnpm --filter <app> build`.
   - Inspect both `dist/manifest.json` and `dist-<browser>/manifest.json`. The
     Chrome manifest must not change because of the port.
   - Firefox: `pnpm dlx addons-linter apps/<app>/dist-firefox` must report no
     errors. Trace each warning to the bundled code it names, then record the
     accepted ones and why in the app README. Expected: feature-checked APIs,
     React DOM's `innerHTML` helper (confirm the source has no
     `dangerouslySetInnerHTML`), and, for a desktop-only port below Firefox
     142, the Android data-collection minimum-version warning.
   - Load the build manually (Firefox: `about:debugging` → This Firefox → Load
     Temporary Add-on → `dist-firefox/manifest.json`) and check every surface,
     permission prompt, and keyboard command.

6. **Document.** Update the app README (outputs, loading, per-browser behavior,
   and permissions), the AGENTS.md "Browser portability" section, the root
   README's "Running" section for the app, and the app's CI build step if CI
   should build it.

## Firefox manifest checklist

| Chrome                                   | Firefox                                                                                                                                                                       |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `background.service_worker`              | `background.scripts: [<same file>]`, keeping `type: 'module'` (an event page)                                                                                                 |
| `minimum_chrome_version`                 | Remove. Use `browser_specific_settings.gecko.strict_min_version`                                                                                                              |
| —                                        | `gecko.id` (permanent once published on AMO) and `gecko.data_collection_permissions` (required for new AMO listings; Firefox 140+)                                            |
| `side_panel` + `sidePanel` permission    | `sidebar_action.default_panel`, with `open_at_install: false` to match Chrome, and no `sidePanel` permission. Open it with `browser.sidebarAction.open()` from a user gesture |
| `offscreen` permission and its page      | Remove both. The event page can use DOM APIs itself                                                                                                                           |
| `optional_permissions`, `activeTab`      | Same                                                                                                                                                                          |
| Chrome-only APIs (`chrome.offscreen`, …) | Feature-check at the call site                                                                                                                                                |
