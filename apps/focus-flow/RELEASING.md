# Releasing Focus Flow

## Before every release

1. Bump `version` in `public/manifest.json`. Stores reject a version they have
   already seen.
2. Run the repository checks: `pnpm typecheck`, `pnpm lint`, and `pnpm test`.
3. Build both browsers with `pnpm --filter focus-flow build`, then inspect
   `dist/manifest.json` and `dist-firefox/manifest.json`.
4. Follow the browser checks in the README's [Verification](README.md#verification)
   section in Chrome and Firefox.

## addons.mozilla.org

1. Lint: `pnpm dlx addons-linter apps/focus-flow/dist-firefox`. Expected warnings:
   the guarded `offscreen` calls (Chrome only) and `innerHTML` inside React DOM.
2. Package: `cd apps/focus-flow/dist-firefox && zip -r ../focus-flow-firefox.zip .`
3. Upload the source, because Vite bundles and minifies the code. From the repo
   root, `git archive --format=zip -o focus-flow-source.zip HEAD` produces it, so
   commit first. Reviewer build instructions: Node 22 (`.nvmrc`) and pnpm 12.3.4
   (`packageManager` in the root `package.json`, available through
   `corepack enable`), then `pnpm install --frozen-lockfile` and
   `pnpm --filter focus-flow build`. The output is `apps/focus-flow/dist-firefox/`.
   Before uploading, build the archive in a clean directory and confirm the
   output matches the package.
4. Mark the add-on as desktop only; the manifest has no `gecko_android` settings.
5. Declare no data collection, matching the manifest, and use the README's
   [Privacy](README.md#privacy) statement. A privacy policy is only required when
   data leaves the device.
6. In the reviewer notes, explain the expected linter warnings and include the
   build instructions above.

The add-on ID `focus-flow@browserbits` is permanent once the first version is
uploaded.
