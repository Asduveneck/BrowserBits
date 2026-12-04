import { defineManifest } from '@crxjs/vite-plugin'

export default defineManifest({
  manifest_version: 3,
  name: 'BrowserBits Toolbox',
  version: '0.1.0',
  description: 'Small browser utilities: copy the current page URL or Markdown link.',
  action: {
    default_popup: 'src/popup/index.html',
    default_title: 'BrowserBits Toolbox',
  },
  side_panel: { default_path: 'src/sidepanel/index.html' },
  // action.openPopup is available to ordinary extensions from Chrome 127.
  minimum_chrome_version: '127',
  background: {
    service_worker: 'src/background/index.ts',
    type: 'module',
  },
  commands: {
    // Chrome ignores descriptions for its built-in _execute_action command.
    'copy-link': {
      description: 'copy-link',
    },
  },
  // activeTab — chrome.tabs.query reads title and URL after the toolbar action.
  // Clipboard writes run from a button gesture and need no clipboard permission.
  // storage — chrome.storage.local persists the appearance preference.
  // sidePanel — chrome.sidePanel.open opens the persistent utility panel.
  permissions: ['activeTab', 'storage', 'sidePanel'],
  // tabs (optional) — requested only from the panel's "Follow tabs
  // automatically" button (chrome.permissions.request) so chrome.tabs.query can
  // read the active tab's title and URL after every tab switch. Removable from
  // the panel with chrome.permissions.remove.
  optional_permissions: ['tabs'],
})
