// background.ts  (compiled to background.js)
import type { TimerState, BgMessage, TimerMode } from './types'
import { applyTick, applySessionEnd } from './timer-logic'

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
  notificationSetting: 'quiet',
  completionBehavior: 'stop',
}

type DurationKey = 'workDuration' | 'shortBreakDuration' | 'longBreakDuration'
const DURATION_KEY_FOR_MODE: Record<TimerMode, DurationKey> = {
  work: 'workDuration',
  short_break: 'shortBreakDuration',
  long_break: 'longBreakDuration',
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

  const colors: Record<TimerMode, string> = {
    work: '#e05252',
    short_break: '#52b788',
    long_break: '#4895ef',
  }
  chrome.action.setBadgeBackgroundColor({ color: colors[state.mode] })

  if (state.remaining < 0) {
    // Overtime — show "+" to signal the session has overrun
    chrome.action.setBadgeText({ text: '+' })
    return
  }

  const m = Math.floor(state.remaining / 60)
  const s = state.remaining % 60
  chrome.action.setBadgeText({ text: m > 0 ? `${m}m` : `${s}s` })
}

// ── Notifications ────────────────────────────────────────────────────────────
function maybeNotify(title: string, message: string) {
  if (state.notificationSetting === 'off') return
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

  const { next, sessionEnded } = applyTick(state)
  state = next
  updateBadge()

  if (sessionEnded) {
    handleSessionEnd()
  } else {
    saveState()
    broadcast({ type: 'TICK', state: { ...state } })
  }
})

function handleSessionEnd() {
  const isWork = state.mode === 'work'

  // Notify first (before state mutates so notificationSetting is still readable)
  if (isWork) {
    maybeNotify('Focus session complete!', "Great work. Take a break when you're ready.")
  } else {
    maybeNotify('Break over!', 'Ready for the next focus session?')
  }

  state = applySessionEnd(state)

  // If timer stopped, clear the alarm
  if (!state.running) {
    chrome.alarms.clear('timerTick')
  }

  saveState()
  // SESSION_COMPLETE signals a natural session end (not a skip or manual change)
  broadcast({ type: 'SESSION_COMPLETE', state: { ...state } })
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
      if (state.mode === 'work' && state.remaining <= 0) {
        // Overtime reset — queue the correct break (paused) based on sessions already completed
        const isLong =
          state.longBreakEnabled && state.sessionsCompleted % state.longBreakAfter === 0
        state.mode = isLong ? 'long_break' : 'short_break'
        state.total = isLong ? state.longBreakDuration : state.shortBreakDuration
        state.remaining = state.total
      } else {
        state.remaining = state.total
      }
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
      broadcast({ type: 'SESSION_CHANGE', state: { ...state } })
      break
    }

    case 'SET_TIMER': {
      const prev = { ...state }
      Object.assign(state, msg.payload)

      // If the duration for the currently active (paused) phase changed,
      // resync the countdown to reflect it immediately.
      const activeDurationKey = DURATION_KEY_FOR_MODE[state.mode]
      if (
        !state.running &&
        activeDurationKey in msg.payload &&
        prev[activeDurationKey] !== state[activeDurationKey]
      ) {
        state.remaining = state[activeDurationKey]
        state.total = state[activeDurationKey]
      }

      saveState()
      sendResponse({ state: { ...state } })
      break
    }
  }
  return true
})
