# BrowserBits

A monorepo for building small, independently installable Chrome extensions —
and a personal playground for practising AI-assisted software development.

---

## Repository structure

```
BrowserBits/
├── apps/
│   ├── attention-guard/  # Scheduled and Deep Work website blocking
│   ├── focus-flow/       # Focus timer, tasks, and session-aware blocking
│   └── playground/       # Proof-of-concept extension (popup + background + scripting)
├── packages/
│   ├── blocker-core/     # Browser-independent blocking policy engine
│   ├── extension-utils/  # Typed Chrome API helpers
│   └── ui/               # Shared React components
├── .ai/                  # Reusable AI development skills
├── AGENTS.md             # Instructions for AI coding agents
└── README.md
```

- **`apps/`** — each subdirectory is an independent Chrome extension. Build and
  install them separately.
- **`packages/`** — shared TypeScript libraries. No build step; Vite in each app
  compiles them directly from source.

---

## Prerequisites

- **nvm** (recommended) — manages the correct Node version automatically
- **Node.js 22** (LTS)
- **pnpm 12** — managed via Corepack (see below)

---

## Installation

```bash
git clone <repo-url> BrowserBits
cd BrowserBits

# Use the correct Node version
nvm install   # installs the version from .nvmrc (22)
nvm use

# Enable Corepack so Node automatically uses the correct pnpm version
corepack enable

# Install all workspace dependencies
pnpm install
```

Corepack reads the `packageManager` field in `package.json` and activates the
correct pnpm version. You do not need to install pnpm separately after enabling
Corepack.

---

## Development commands

| Command                      | Description                                  |
| ---------------------------- | -------------------------------------------- |
| `pnpm dev`                   | Start the playground dev server              |
| `pnpm build`                 | Production build of the playground extension |
| `pnpm test`                  | Run unit tests (Vitest)                      |
| `pnpm typecheck`             | TypeScript check across all packages         |
| `pnpm lint`                  | ESLint across the repo                       |
| `pnpm lint:fix`              | ESLint with auto-fix                         |
| `pnpm format`                | Prettier (write)                             |
| `pnpm format:check`          | Prettier (check, for CI)                     |
| `pnpm --filter <name> dev`   | Dev server for a specific extension          |
| `pnpm --filter <name> build` | Build a specific extension                   |

`pnpm dev` targets the playground by default. Use `--filter` to target another
app, such as `pnpm --filter attention-guard dev`.

## Running Attention Guard

```bash
pnpm --filter attention-guard build
# Output: apps/attention-guard/dist/
```

Load that `dist/` directory as an unpacked extension. Attention Guard requests
access only to domains the user saves, then enforces always-on, scheduled, or
Deep Work-only rules. See `apps/attention-guard/README.md` for its permission
rationale and architecture.

---

## Running the playground extension

### Development (with HMR)

```bash
pnpm dev
# Vite starts; CRXJS outputs to apps/playground/dist/
```

Then load `apps/playground/dist/` into Chrome (see below). The popup reloads
automatically on changes. Note: CRXJS is currently in v2 beta; HMR has known
rough edges. Verify behavior against the production build when in doubt.

### Production build

```bash
pnpm build
# Output: apps/playground/dist/
```

### Loading into Chrome

1. Open `chrome://extensions`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select `apps/playground/dist/`

The BrowserBits icon appears in the toolbar. Click it to open the popup.

**What the playground does:**

- The popup shows a counter. **Increment** increases it and persists the value
  to `chrome.storage.local`.
- **Send to Page** injects a small indigo overlay into the active tab using
  `chrome.scripting.executeScript`. The overlay disappears after 3 seconds.
- Permissions used: `storage`, `activeTab`, `scripting`. No host permissions
  or persistent content scripts are needed.

---

## Git hooks

Husky installs Git hooks automatically during `pnpm install` (via the `prepare`
script).

| Hook         | Runs            | What it does                                           |
| ------------ | --------------- | ------------------------------------------------------ |
| `pre-commit` | On every commit | `lint-staged` — ESLint + Prettier on staged files only |
| `pre-push`   | On every push   | `pnpm typecheck && pnpm test`                          |

TypeScript checking and tests run on push rather than commit to keep commits
fast.

To skip hooks when necessary (use sparingly): `git commit --no-verify`

---

## Testing

Tests are co-located with source files as `*.test.ts`. Run all tests from the
root:

```bash
pnpm test
```

**Philosophy:**

- Test reusable logic (storage helpers, data transformations, behavior easy to
  regress).
- Mock Chrome globals per-test with `vi.stubGlobal('chrome', ...)`.
- Do not test Chrome extension loading, manifest behavior, or browser rendering.
- No coverage targets — test what is valuable.

---

## Creating another extension

1. Copy the structure from `apps/playground/` as a starting point.
2. Follow the step-by-step procedure in `.ai/skills/new-extension.md`.
3. Run `pnpm --filter <name> build` and load the `dist/` into Chrome to verify.

---

## Shared packages

### `@browserbits/ui`

Reusable React components. Currently exports `Button`.

```ts
import { Button } from '@browserbits/ui'
```

### `@browserbits/extension-utils`

Typed helpers for Chrome APIs.

```ts
import { getStorage, setStorage, sendToTab } from '@browserbits/extension-utils'
```

Reference them in `package.json` with `"workspace:*"`:

```json
"dependencies": {
  "@browserbits/ui": "workspace:*",
  "@browserbits/extension-utils": "workspace:*"
}
```

### `@browserbits/blocker-core`

Browser-independent domain normalization, matching, condition evaluation,
temporary grants, and declarative-net-request policy compilation. Focus Flow and
Attention Guard consume the same core while keeping their Chrome adapters and
product-specific state independent.

---

## AI development setup

- **`AGENTS.md`** — standing instructions for AI coding agents (Claude Code,
  Codex, etc.). Read by agents at the start of every session.
- **`.ai/skills/`** — reusable task-specific procedures (creating extensions,
  reviewing manifests, pre-done checklists).
- **`.ai/README.md`** — explains the distinction between these files and normal
  documentation.

The goal is to make AI assistance predictable and reviewable, not to have AI
generate everything automatically.
