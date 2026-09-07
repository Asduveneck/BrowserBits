chrome.runtime.onInstalled.addListener(() => {
  console.log('[BrowserBits] Extension installed.')
})

// The background service worker forwards nothing for now — it exists to prove
// the three-environment architecture (popup / background / content) compiles
// and loads correctly.
chrome.runtime.onMessage.addListener((_message, _sender, sendResponse) => {
  sendResponse({ ok: true })
})
