// Writes dist-firefox/ from the Chrome build in dist/. The bundle is shared; only
// the manifest differs, and the code feature-detects the remaining gaps
// (src/platform/openWorkspace.ts). Run from the app directory after vite build.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const chrome = JSON.parse(readFileSync('dist/manifest.json', 'utf8'))
const { side_panel: sidePanel, ...firefox } = chrome
delete firefox.minimum_chrome_version

// Firefox runs MV3 background scripts as an event page, not a service worker.
// CRXJS's loader is a module that imports the bundled worker.
firefox.background = { scripts: [chrome.background.service_worker], type: 'module' }
// Firefox's side panel is the sidebar, opened with sidebarAction.open().
firefox.sidebar_action = {
  default_panel: sidePanel.default_path,
  default_title: chrome.action.default_title,
  // Chrome does not open the side panel at install; match it.
  open_at_install: false,
}
firefox.permissions = chrome.permissions.filter((permission) => permission !== 'sidePanel')
firefox.browser_specific_settings = {
  gecko: {
    // Permanent once published on addons.mozilla.org.
    id: 'toolbox@browserbits',
    // Desktop only: no gecko_android key, because Android has no sidebar.
    // data_collection_permissions, required for new AMO listings, needs 140.
    strict_min_version: '140.0',
    data_collection_permissions: { required: ['none'] },
  },
}

rmSync('dist-firefox', { recursive: true, force: true })
cpSync('dist', 'dist-firefox', {
  recursive: true,
  // .vite/ holds CRXJS build metadata, not extension files.
  filter: (source) => !source.includes('/.vite'),
})
writeFileSync('dist-firefox/manifest.json', `${JSON.stringify(firefox, null, 2)}\n`)
