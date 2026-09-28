import { defineManifest } from '@crxjs/vite-plugin'
import type { ManifestV3Export } from '@crxjs/vite-plugin'

const manifest: chrome.runtime.ManifestV3 = {
  manifest_version: 3,
  name: 'Attention Guard',
  version: '1.0.0',
  description: 'Configurable scheduled and deep-work website blocking',
  action: {
    default_popup: 'popup.html',
    default_title: 'Attention Guard',
  },
  options_page: 'options.html',
  background: {
    service_worker: 'src/background/index.ts',
    type: 'module',
  },
  // storage — persists rules, Deep Work state, and temporary access.
  // alarms — wakes the service worker for schedule and temporary-state transitions.
  // declarativeNetRequestWithHostAccess — enforces configured top-level navigation rules.
  permissions: ['storage', 'alarms', 'declarativeNetRequestWithHostAccess'],
  // The options page requests only the exact origins derived from saved domains.
  // The broad optional declaration is not granted at install time.
  optional_host_permissions: ['http://*/*', 'https://*/*'],
  web_accessible_resources: [
    {
      resources: ['blocked.html'],
      matches: ['http://*/*', 'https://*/*'],
    },
  ],
  minimum_chrome_version: '116',
}

// CRXJS beta.26's bundled type predates MV3 optional_host_permissions even
// though Chrome and @types/chrome support it. Keep the workaround at this boundary.
export default defineManifest(manifest as unknown as ManifestV3Export)
