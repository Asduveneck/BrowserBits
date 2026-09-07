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
   ├── manifest.config.ts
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
   - Include `src`, `vite.config.ts`, and `manifest.config.ts` in `include`.

4. **Write `manifest.config.ts`**
   - Use `defineManifest` from `@crxjs/vite-plugin`.
   - Set `manifest_version: 3`.
   - Request **only** the permissions the extension actually needs. Add a comment explaining why each permission is needed.
   - For content scripts, use the narrowest `matches` pattern that works.
   - Reference source files (`.ts`, `.tsx`, `.html`) — CRXJS resolves them.

5. **Write `vite.config.ts`**

   ```ts
   import { defineConfig } from 'vite'
   import react from '@vitejs/plugin-react'
   import { crx } from '@crxjs/vite-plugin'
   import manifest from './manifest.config'

   export default defineConfig({
     plugins: [react(), crx({ manifest })],
   })
   ```

   Omit `react()` if the extension does not use React.

6. **Implement the extension**
   - Keep each environment (popup, background, content) in its own directory.
   - The background service worker must be stateless — it can be terminated at any time.
   - Use `@browserbits/extension-utils` for storage and messaging rather than calling Chrome APIs directly.

7. **Verify**
   - Run the checklist in `.ai/skills/validate-before-done.md`.
   - Load the built `dist/` directory into Chrome as an unpacked extension and confirm it works.
