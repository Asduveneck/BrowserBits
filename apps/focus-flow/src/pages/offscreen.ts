import { playAlert } from '../lib/alertSound'

chrome.runtime.onMessage.addListener((message: { type?: string }) => {
  if (message.type === 'PLAY_BREAK_SOUND') playAlert()
})
