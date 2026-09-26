chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'capture-parking') return
  const saved = await chrome.storage.local.get('parkingShortcutEnabled')
  if (saved.parkingShortcutEnabled !== true) return
  await chrome.windows.create({
    url: chrome.runtime.getURL('index.html?capture=parking'),
    type: 'popup',
    width: 400,
    height: 230,
  })
})
