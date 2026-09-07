// background.ts  (compiled to background.js)
import type { TimerState, BgMessage, TimerMode } from './types'

const DEFAULT_STATE: TimerState = {
  running: false,
  mode: 'work',
  remaining: 25 * 60,
  total: 25 * 60,
  sessionsCompleted: 0,
  workDuration: 25 * 60,
  longBreakDuration: 15 * 60,
  shortBreakDuration: 5 * 60,
  longBreakAfter: 5,
  longBreakEnabled: true,
  customDurations: [],
}

let state: TimerState = { ...DEFAULT_STATE }
let detachedWindowId: number | null = null

// ── Persistence ─────────────────────────────────────────────────────────────
function saveState() {
  chrome.storage.local.set({ timerState: state })
}

async function loadState() {
  const data = await chrome.storage.local.get('timerState')
  if (data.timerState) {
    state = { ...DEFAULT_STATE, ...data.timerState, running: false }
  }
  updateBadge()
}

loadState()

// ── Detached window ──────────────────────────────────────────────────────────
chrome.windows.onRemoved.addListener((wid) => {
  if (wid === detachedWindowId) detachedWindowId = null
})

function openDetached(cb?: (id: number) => void) {
  chrome.windows.create(
    { url: chrome.runtime.getURL('index.html'), type: 'popup', width: 400, height: 600 },
    (win) => {
      if (win?.id != null) {
        detachedWindowId = win.id
        cb?.(win.id)
      }
    },
  )
}

// ── Badge ────────────────────────────────────────────────────────────────────
function updateBadge() {
  if (!state.running) {
    chrome.action.setBadgeText({ text: '' })
    return
  }
  const m = Math.floor(state.remaining / 60)
  const s = state.remaining % 60
  chrome.action.setBadgeText({ text: m > 0 ? `${m}m` : `${s}s` })
  const colors: Record<TimerMode, string> = {
    work: '#e05252',
    short_break: '#52b788',
    long_break: '#4895ef',
  }
  chrome.action.setBadgeBackgroundColor({ color: colors[state.mode] })
}

// ── Notifications ────────────────────────────────────────────────────────────
function notify(title: string, message: string) {
  chrome.notifications.create(`ff-${Date.now()}`, {
    type: 'basic',
    iconUrl: 'icons/icon48.png',
    title,
    message,
    priority: 2,
  })
}

// ── Alarm tick ───────────────────────────────────────────────────────────────
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name !== 'timerTick') return
  if (!state.running) return

  state.remaining = Math.max(0, state.remaining - 1)
  updateBadge()

  if (state.remaining === 0) {
    handleSessionEnd()
  } else {
    saveState()
    broadcast({ type: 'TICK', state: { ...state } })
  }
})

function handleSessionEnd() {
  state.running = false
  chrome.alarms.clear('timerTick')

  if (state.mode === 'work') {
    state.sessionsCompleted += 1
    const isLongBreak =
      state.longBreakEnabled && state.sessionsCompleted % state.longBreakAfter === 0
    if (isLongBreak) {
      state.mode = 'long_break'
      state.total = state.longBreakDuration
      notify('Session complete! 🎉', 'Time for a long break — you earned it.')
    } else {
      state.mode = 'short_break'
      state.total = state.shortBreakDuration
      notify('Session complete! ✅', 'Take a short break.')
    }
  } else {
    state.mode = 'work'
    state.total = state.workDuration
    notify('Break over! 🔔', 'Ready for the next focus session?')
  }

  state.remaining = state.total
  saveState()
  broadcast({ type: 'SESSION_CHANGE', state: { ...state } })
  updateBadge()
}

function broadcast(msg: object) {
  chrome.runtime.sendMessage(msg).catch(() => {})
}

// ── Message handler ──────────────────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-explicit-any
chrome.runtime.onMessage.addListener((msg: BgMessage, _sender, sendResponse: (r: any) => void) => {
  switch (msg.type) {
    case 'GET_STATE':
      sendResponse({ state: { ...state } })
      break

    case 'GET_WINDOW_ID':
      sendResponse({ windowId: detachedWindowId })
      break

    case 'OPEN_WINDOW':
      if (detachedWindowId !== null) {
        chrome.windows.get(detachedWindowId, (win) => {
          if (chrome.runtime.lastError || !win) {
            detachedWindowId = null
            openDetached((id) => sendResponse({ windowId: id }))
          } else {
            chrome.windows.update(detachedWindowId!, { focused: true })
            sendResponse({ windowId: detachedWindowId })
          }
        })
      } else {
        openDetached((id) => sendResponse({ windowId: id }))
      }
      return true // async

    case 'START':
      state.running = true
      chrome.alarms.create('timerTick', { periodInMinutes: 1 / 60 })
      updateBadge()
      saveState()
      sendResponse({ state: { ...state } })
      break

    case 'PAUSE':
      state.running = false
      chrome.alarms.clear('timerTick')
      updateBadge()
      saveState()
      sendResponse({ state: { ...state } })
      break

    case 'RESET':
      state.running = false
      chrome.alarms.clear('timerTick')
      state.remaining = state.total
      updateBadge()
      saveState()
      sendResponse({ state: { ...state } })
      break

    case 'SKIP': {
      state.running = false
      chrome.alarms.clear('timerTick')
      if (state.mode === 'work') {
        state.sessionsCompleted += 1
        const isLong =
          state.longBreakEnabled && state.sessionsCompleted % state.longBreakAfter === 0
        state.mode = isLong ? 'long_break' : 'short_break'
        state.total = isLong ? state.longBreakDuration : state.shortBreakDuration
      } else {
        state.mode = 'work'
        state.total = state.workDuration
      }
      state.remaining = state.total
      updateBadge()
      saveState()
      sendResponse({ state: { ...state } })
      break
    }

    case 'SET_TIMER': {
      const prev = { ...state }
      Object.assign(state, msg.payload)
      if (
        msg.payload.workDuration &&
        prev.workDuration !== msg.payload.workDuration &&
        state.mode === 'work' &&
        !state.running
      ) {
        state.remaining = state.workDuration
        state.total = state.workDuration
      }
      saveState()
      sendResponse({ state: { ...state } })
      break
    }
  }
  return true
})
