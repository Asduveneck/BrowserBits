# Attention Guard

Attention Guard is a standalone BrowserBits Chrome extension for rule-based site
blocking.

> **Status:** work in progress. It is not published to any store; build it from
> source to try it.

The first phase supports always-on, scheduled, and Deep Work-only domain rules,
plus 5, 10, and 15 minute temporary access.

## Build and install

```bash
pnpm --filter attention-guard build
```

Load `apps/attention-guard/dist` from `chrome://extensions` using **Load unpacked**.

## Permissions

- `storage` persists rules, Deep Work state, and temporary access across service
  worker restarts.
- `alarms` wakes the worker when a schedule, Deep Work session, or temporary
  access period changes.
- `declarativeNetRequestWithHostAccess` enforces configured rules on top-level
  navigations.
- Optional HTTP/HTTPS host access is requested only when the user saves a domain.
  The broad declaration lets the options page request the exact configured
  origins at runtime; no origin is granted at installation.

The background worker owns enforcement and runtime state. The React pages only
send typed commands. Browser-independent matching, schedule evaluation, and DNR
policy compilation come from `@browserbits/blocker-core`; converting its templates
into `declarativeNetRequest` rules comes from `@browserbits/blocker-dnr`. Both are also
consumed by Focus Flow.
