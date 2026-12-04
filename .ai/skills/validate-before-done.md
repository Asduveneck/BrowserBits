# Skill: Validate before declaring a task complete

Run through this checklist before telling the user a task is finished.
Do not claim something works unless you have actually verified it.

---

## Checklist

### Code quality

- [ ] `pnpm typecheck` passes with zero errors.
- [ ] `pnpm lint` passes with zero errors (warnings are acceptable if pre-existing).
- [ ] `pnpm format:check` passes, or `pnpm format` has been run.

### Build

- [ ] `pnpm build` (or `pnpm --filter <app> build`) completes without errors.
- [ ] The `dist/` directory exists and contains a `manifest.json`.

### Manifest

- [ ] Inspect `dist/manifest.json` — it is valid MV3.
- [ ] For apps that ship for Firefox (Focus Flow, Toolbox), also inspect
      `dist-firefox/manifest.json` and run
      `pnpm dlx addons-linter apps/<app>/dist-firefox` (no errors).
- [ ] No unnecessary permissions are present. (See `review-manifest.md`.)

### Extension loading

- [ ] The `dist/` directory can be loaded as an unpacked extension in Chrome
      (`chrome://extensions` → Developer mode → Load unpacked).
- [ ] No errors appear on the Extensions page after loading.
- [ ] The popup opens without a blank screen or console errors.

### Consistency

- [ ] New patterns introduced are consistent with existing patterns in the repo.
      If you deviated, you updated `AGENTS.md` to reflect the new convention.
- [ ] No dead code, unused imports, or commented-out blocks were left behind.
- [ ] Documentation was updated if an architectural convention changed.

### Scope

- [ ] The change does exactly what was asked — no more, no less.
- [ ] No speculative abstractions or premature generalisations were introduced.
