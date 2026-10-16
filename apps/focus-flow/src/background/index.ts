// Focus Flow service worker (compiled to background.js).
//
// Every Chrome event runs through one queue so timer, activity, and blocking
// updates never interleave. This file only wires events to the worker modules.
import type { BgMessage } from '../types'
import { readProgress } from '../lib/blocking'
import { loadActivity } from './activity'
import { loadHealthyBreakSettings } from './alerts'
import { BLOCKING_ALARM, BLOCKING_RECHECK } from './blocking'
import { PUSH_MESSAGE_TYPES, handleMessage } from './messages'
import { PARKING_COMMAND, openParkingCapture } from './parking'
import { blocker, worker } from './state'
import { migrateStorage } from './storage-version'
import {
  TIMER_ALARM,
  advanceTimer,
  broadcastTick,
  loadTimer,
  saveTimerState,
  syncTicking,
  updateBadge,
} from './timer'
import { forgetDetachedWindow } from './window'

const ready = (async () => {
  await migrateStorage()
  await loadTimer(Date.now())
  await loadHealthyBreakSettings()
  await loadActivity()
  await saveTimerState()
  updateBadge()
  try {
    await blocker.initialize()
  } catch (error) {
    blocker.error = String(error)
    await chrome.alarms.create(BLOCKING_RECHECK, { periodInMinutes: 1 })
  }
})()

/** Inputs that change which sites are blocked. */
function enforcementKey() {
  const { running, mode } = worker.timer
  return JSON.stringify({ running, mode, progress: worker.blockingProgress })
}

let pending: Promise<unknown> = Promise.resolve()
function enqueue<T>(operation: () => Promise<T> | T): Promise<T> {
  const next = pending.then(async () => {
    await ready
    const now = Date.now()
    const day = JSON.stringify(worker.blockingProgress)
    worker.blockingProgress = readProgress(worker.blockingProgress, now)
    if (day !== JSON.stringify(worker.blockingProgress)) {
      await saveTimerState()
      await blocker.sync()
    }
    const before = enforcementKey()
    await advanceTimer(now)
    const result = await operation()
    await saveTimerState()
    updateBadge()
    await syncTicking(onDisplayTick)
    if (before !== enforcementKey()) await blocker.sync()
    return result
  })
  pending = next.catch(() => {})
  return next
}

function onDisplayTick() {
  void enqueue(broadcastTick).catch(console.error)
}

chrome.runtime.onMessage.addListener(
  (msg: BgMessage, sender, respond: (response: unknown) => void) => {
    if (!msg || typeof msg.type !== 'string' || PUSH_MESSAGE_TYPES.includes(msg.type)) return false
    enqueue(() => handleMessage(msg, sender))
      .then((response) => {
        if (response !== undefined) respond(response)
      })
      .catch((error: unknown) =>
        respond({ ok: false, error: error instanceof Error ? error.message : String(error) }),
      )
    return true
  },
)

chrome.alarms.onAlarm.addListener((alarm) => {
  void enqueue(async () => {
    if (alarm.name === BLOCKING_ALARM || alarm.name === BLOCKING_RECHECK) await blocker.sync()
    else if (alarm.name === TIMER_ALARM) broadcastTick()
  }).catch(console.error)
})

chrome.tabs.onUpdated.addListener((_id, change) => {
  if (change.url || change.status === 'complete')
    void enqueue(() => blocker.sync()).catch(console.error)
})
chrome.tabs.onRemoved.addListener((id) => {
  void enqueue(() => blocker.closeTab(id)).catch(console.error)
})
chrome.permissions.onRemoved.addListener(() => {
  void enqueue(() => blocker.sync()).catch(console.error)
})
chrome.permissions.onAdded.addListener(() => {
  void enqueue(() => blocker.sync()).catch(console.error)
})
chrome.runtime.onStartup.addListener(() => {
  void enqueue(() => blocker.clearGrants()).catch(console.error)
})
chrome.runtime.onInstalled.addListener(() => {
  void enqueue(() => blocker.clearGrants()).catch(console.error)
})

chrome.windows.onRemoved.addListener(forgetDetachedWindow)

chrome.commands.onCommand.addListener((command) => {
  if (command === PARKING_COMMAND) openParkingCapture().catch(console.error)
})
