// Writes dist-firefox/ from the Chrome build in dist/. The bundle is shared; only
// the manifest differs, and the code feature-detects the remaining gaps.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'

const chrome = JSON.parse(readFileSync('public/manifest.json', 'utf8'))
const firefox = { ...chrome }
delete firefox.minimum_chrome_version

// Firefox runs MV3 background scripts as an event page, not a service worker.
firefox.background = { scripts: ['background.js'], type: 'module' }
// The event page can play audio itself; Firefox has no offscreen API.
firefox.permissions = chrome.permissions.filter((permission) => permission !== 'offscreen')
firefox.browser_specific_settings = {
  gecko: {
    // Permanent once published on addons.mozilla.org.
    id: 'focus-flow@browserbits',
    // MessageSender.documentId and getContexts({ documentIds }) need 153.
    strict_min_version: '153.0',
    data_collection_permissions: { required: ['none'] },
  },
}

rmSync('dist-firefox', { recursive: true, force: true })
cpSync('dist', 'dist-firefox', {
  recursive: true,
  // offscreen.html and its script entry are Chrome-only.
  filter: (source) => !/^offscreen[.-]/.test(basename(source)),
})
writeFileSync('dist-firefox/manifest.json', `${JSON.stringify(firefox, null, 2)}\n`)
