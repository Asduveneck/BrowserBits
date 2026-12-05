chrome.commands.onCommand.addListener((command) => {
  if (command === 'copy-link') {
    void chrome.action.openPopup().catch((error: unknown) => {
      console.error('Unable to open the Toolbox copy popup:', error)
    })
  }
})
