// Session-end notifications, the loud break alert, and the healthy-break tab.
import type { HealthyBreakSettings, NotificationSetting, TimerMode } from '../types'
import { playAlert } from '../lib/alertSound'
import { DEFAULT_HEALTHY_BREAK_SETTINGS, normalizeHealthyBreakSettings } from '../lib/healthyBreaks'

let healthyBreakSettings: HealthyBreakSettings = { ...DEFAULT_HEALTHY_BREAK_SETTINGS }

export async function loadHealthyBreakSettings() {
  const data = await chrome.storage.local.get('healthyBreakSettings')
  healthyBreakSettings = normalizeHealthyBreakSettings(data.healthyBreakSettings)
}

export function getHealthyBreakSettings(): HealthyBreakSettings {
  return healthyBreakSettings
}

export async function updateHealthyBreakSettings(patch: Partial<HealthyBreakSettings>) {
  healthyBreakSettings = normalizeHealthyBreakSettings({ ...healthyBreakSettings, ...patch })
  await chrome.storage.local.set({ healthyBreakSettings })
  return healthyBreakSettings
}

function notify(setting: NotificationSetting, title: string, message: string) {
  if (setting === 'off') return
  chrome.notifications.create(`ff-${Date.now()}`, {
    type: 'basic',
    iconUrl: 'icons/icon48.png',
    title,
    message,
    priority: 2,
  })
}

async function playBreakSound() {
  // Firefox has no offscreen API, but its background page is a document.
  if (!chrome.offscreen) {
    playAlert()
    return
  }
  try {
    await chrome.offscreen.createDocument({
      url: 'offscreen.html',
      reasons: [chrome.offscreen.Reason.AUDIO_PLAYBACK],
      justification: 'Play the user-selected loud break-end alert.',
    })
  } catch {
    // A single offscreen document may already exist.
  }
  chrome.runtime.sendMessage({ type: 'PLAY_BREAK_SOUND' }).catch(() => {})
}

function notifyBreakEnd() {
  const level = healthyBreakSettings.notificationLevel
  chrome.notifications.create(`ff-${Date.now()}`, {
    type: 'basic',
    iconUrl: 'icons/icon48.png',
    title: 'Break over',
    message: 'Return when you are ready. Your next focus session is paused.',
    priority: level === 'loud' ? 2 : 0,
    // Firefox rejects the unknown `silent` option, and its notifications are not chimed anyway.
    ...(level === 'quiet' && !chrome.runtime.getURL('').startsWith('moz-extension:')
      ? { silent: true }
      : {}),
  })
  if (level === 'loud') void playBreakSound()
}

export function notifySessionEnd(completedMode: TimerMode, setting: NotificationSetting) {
  if (completedMode === 'work') {
    notify(setting, 'Focus session complete!', "Great work. Take a break when you're ready.")
  } else if (healthyBreakSettings.enabled) {
    notifyBreakEnd()
  } else {
    notify(setting, 'Break over!', 'Ready for the next focus session?')
  }
}

async function openBreakTab() {
  const url = chrome.runtime.getURL('break.html')
  const existing = await chrome.tabs.query({ url })
  if (existing[0]?.id != null) {
    await chrome.tabs.update(existing[0].id, { active: true })
    if (existing[0].windowId != null) {
      await chrome.windows.update(existing[0].windowId, { focused: true })
    }
    return
  }
  await chrome.tabs.create({ url })
}

export function openBreakTabIfEnabled() {
  if (healthyBreakSettings.enabled && healthyBreakSettings.openBreakTab) {
    openBreakTab().catch(console.error)
  }
}
