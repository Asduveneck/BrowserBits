import { defineManifest } from '@crxjs/vite-plugin'

export default defineManifest({
  manifest_version: 3,
  name: 'BrowserBits Playground',
  version: '0.1.0',
  description: 'Playground extension proving the BrowserBits monorepo architecture.',
  action: {
    default_popup: 'src/popup/index.html',
    default_title: 'BrowserBits Playground',
  },
  background: {
    service_worker: 'src/background/index.ts',
    type: 'module',
  },
  // storage   — chrome.storage.local used for counter persistence
  // activeTab — grants access to the current tab on user gesture (popup click)
  // scripting — chrome.scripting.executeScript to inject the indicator on demand
  //
  // No host_permissions and no declarative content_scripts are needed:
  // the indicator is injected only when the user clicks "Send to Page",
  // which constitutes the user gesture that satisfies activeTab.
  permissions: ['storage', 'activeTab', 'scripting'],
})
