# Skill: Create a new BrowserBits extension

Use this procedure when adding a new Chrome extension under `apps/`.

---

## Steps

1. **Create the app directory**

   ```
   apps/<extension-name>/
   ├── src/
   │   ├── popup/        (if the extension has a popup)
   │   ├── background/   (if it needs a service worker)
   │   └── content/      (if it needs a content script)
   ├── manifest.config.ts or public/manifest.json
   ├── vite.config.ts
   ├── package.json
   └── tsconfig.json
   ```

2. **Write `package.json`**
   - Set `"name"` to a short, lowercase slug (not scoped — it is an app, not a library).
   - Include `"scripts": { "dev": "vite", "build": "vite build", "typecheck": "tsc --noEmit" }`.
   - Add only the dependencies actually used.
   - Reference internal packages with `"workspace:*"`.

3. **Write `tsconfig.json`**
   - Extend `../../tsconfig.base.json`.
   - Add `"types": ["chrome", "vite/client"]` if using Chrome APIs.
   - Include `src`, `vite.config.ts`, and any TypeScript manifest config in `include`.

4. **Choose and write the manifest**
   - Use a TypeScript `manifest.config.ts` with CRXJS for a conventional extension
     when that matches the app's build structure.
   - A static JSON manifest and manual Vite entries are acceptable when the app
     genuinely needs them. Document that choice and its build behavior in the app
     README.
   - Set `manifest_version: 3`.
   - Request **only** the permissions the extension actually needs. Explain each
     permission inline in a TypeScript manifest config or in the app README for a
     static JSON manifest.
   - For content scripts, use the narrowest `matches` pattern that works.
   - With CRXJS, reference source files (`.ts`, `.tsx`, `.html`) and let CRXJS
     resolve them.

5. **Write `vite.config.ts`**

   For a conventional CRXJS-based React extension:

   ```ts
   import { defineConfig } from 'vite'
   import react from '@vitejs/plugin-react'
   import { crx } from '@crxjs/vite-plugin'
   import manifest from './manifest.config'

   export default defineConfig({
     plugins: [react(), crx({ manifest })],
   })
   ```

   Omit `react()` if the extension does not use React. For a manual Vite build,
   configure only the required entries and document how the manifest and static
   assets reach `dist/`.

6. **Implement the extension**
   - Keep each environment (popup, background, content) in its own directory.
   - The background service worker must be stateless — it can be terminated at any time.
   - Reuse helpers from `@browserbits/extension-utils` when they fit. Direct Chrome
     API calls are acceptable for app-specific orchestration; do not expand the
     shared package solely to hide every `chrome.*` call.

7. **Verify**
   - Run the checklist in `.ai/skills/validate-before-done.md`.
   - Build this app with `pnpm --filter <extension-name> build`; the root
     `pnpm build` command builds Playground only.
   - Load the built `dist/` directory into Chrome as an unpacked extension and confirm it works.
