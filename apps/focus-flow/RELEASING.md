# Releasing Focus Flow

## Before every release

1. Bump `version` in `public/manifest.json`. Stores reject a version they have
   already seen.
2. In [CHANGELOG.md](CHANGELOG.md), rename "Unreleased" to the new version,
   as `## 1.2.3 — 2026-11-01`, and start a new empty "Unreleased" section. This
   heading is what triggers the release, and its section becomes the release
   notes.
3. Run the repository checks: `pnpm typecheck`, `pnpm lint`, and `pnpm test`.
4. Build both browsers with `pnpm --filter focus-flow build`, then inspect
   `dist/manifest.json` and `dist-firefox/manifest.json`.
5. Lint the Firefox build: `pnpm dlx addons-linter apps/focus-flow/dist-firefox`.
   Expected warnings: the guarded `offscreen` calls (Chrome only) and
   `innerHTML` inside React DOM.
6. Follow the browser checks in the README's [Verification](README.md#verification)
   section in Chrome and Firefox.

## Build the release

Every release ships the same version to both stores. Make the version bump and
changelog heading in a PR and merge it into `main`. There is no manual tagging.

On each push to `main`, after the checks pass, CI (`.github/workflows/ci.yml`)
releases Focus Flow if all of these hold:

- `public/manifest.json` has a version, say `1.2.3`
- CHANGELOG.md has a `## 1.2.3` heading
- the tag `focus-flow-v1.2.3` does not exist yet

It then builds from that commit in a clean checkout and creates the tag and a
GitHub Release with three files:

- `focus-flow-v1.2.3-chrome.zip`: the Chrome extension, packaged from `dist/`
- `focus-flow-v1.2.3-firefox.zip`: the Firefox add-on, packaged from `dist-firefox/`
- `focus-flow-v1.2.3-source.zip`: the source, from `git archive`

Pushes that change no version, such as docs or package changes not yet shipped,
release nothing. If the release job fails, fix the cause and push again or
re-run the job; it retries because the tag was not created.

Because all three files come from the same clean checkout, the source archive
builds the uploaded packages; there is no separate local comparison step.
Submission to both stores is manual: download the files from the GitHub Release.

## Chrome Web Store

1. Upload the Chrome zip as a new package in the developer dashboard.
2. Justify each permission using the README's
   [Blocking permissions](README.md#blocking-permissions) section and the
   `offscreen` note under Healthy breaks.
3. In the privacy practices, declare no data collection and use the README's
   [Privacy](README.md#privacy) statement.

## addons.mozilla.org

1. Upload the Firefox zip.
2. Upload the source zip, because Vite bundles and minifies the code. Reviewer
   build instructions: Node 22 (`.nvmrc`) and pnpm 12.3.4 (`packageManager` in
   the root `package.json`, available through `corepack enable`), then
   `pnpm install --frozen-lockfile` and `pnpm --filter focus-flow build`. The
   output is `apps/focus-flow/dist-firefox/`.
3. Mark the add-on as desktop only; the manifest has no `gecko_android` settings.
4. Declare no data collection, matching the manifest, and use the README's
   [Privacy](README.md#privacy) statement. A privacy policy is only required when
   data leaves the device.
5. In the reviewer notes, explain the expected linter warnings and include the
   build instructions above.

The add-on ID `focus-flow@browserbits` is permanent once the first version is
uploaded.
