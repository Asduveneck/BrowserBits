// The Pomodoro countdown. It is anchored to the wall clock rather than counted
// in ticks: Chrome fires alarms at most every 30 seconds for packed extensions
// and can stop the worker between them, so any tick only catches the
// countdown up to the current time.
import type { BgPush, TimerMode, TimerState } from '../types'
import { completeFocus, readProgress } from '../lib/blocking'
import { closeSegment, openPinnedSegment } from './activity'
import { notifySessionEnd, openBreakTabIfEnabled } from './alerts'
import { worker } from './state'
import {
  DEFAULT_TIMER_STATE,
  applyElapsed,
  applyReset,
  applySessionEnd,
  applySkip,
} from './timer-logic'

export const TIMER_ALARM = 'timerTick'
/** Chrome's minimum alarm period for packed extensions. Wakes a stopped worker. */
const HEARTBEAT_MINUTES = 0.5
/** While the worker is alive, push a display update every second. */
const DISPLAY_TICK_MS = 1000
/** A longer gap since the last tick means the browser was closed, not just the worker stopped. */
const STALE_TICK_MS = 2 * 60_000

type DurationKey = 'workDuration' | 'shortBreakDuration' | 'longBreakDuration'
const DURATION_KEY_FOR_MODE: Record<TimerMode, DurationKey> = {
  work: 'workDuration',
  short_break: 'shortBreakDuration',
  long_break: 'longBreakDuration',
}

const BADGE_COLORS: Record<TimerMode, string> = {
  work: '#e05252',
  short_break: '#52b788',
  long_break: '#4895ef',
}

export function timerResponse() {
  return { state: { ...worker.timer } }
}

export function broadcast(message: BgPush) {
  chrome.runtime.sendMessage(message).catch(() => {})
}

export function saveTimerState() {
  return chrome.storage.local.set({
    timerState: worker.timer,
    timerAnchor: worker.anchor,
    lastTickAt: worker.lastTickAt,
    blockingProgress: worker.blockingProgress,
  })
}

export async function loadTimer(now: number) {
  const data = await chrome.storage.local.get([
    'timerState',
    'timerAnchor',
    'lastTickAt',
    'blockingProgress',
  ])
  const saved: TimerState = { ...DEFAULT_TIMER_STATE, ...data.timerState }
  worker.lastTickAt = data.lastTickAt ?? now
  worker.blockingProgress = readProgress(data.blockingProgress, now)
  // A worker stopped between heartbeats resumes from the wall clock. After a
  // longer gap, pause at the remaining time recorded by the last tick.
  const resume =
    saved.running && data.timerAnchor != null && now - worker.lastTickAt <= STALE_TICK_MS
  worker.timer = resume ? saved : { ...saved, running: false }
  worker.anchor = resume ? data.timerAnchor : null
}

/** Replace the timer state, re-anchoring the countdown only when it actually changed. */
function setTimer(next: TimerState, at = Date.now()) {
  const prev = worker.timer
  worker.timer = next
  if (!next.running) worker.anchor = null
  else if (!prev.running || next.mode !== prev.mode || next.remaining !== prev.remaining)
    worker.anchor = { at, remaining: next.remaining }
}

/** Only a new or reset focus session may earn another daily completion. */
function startNewFocusCount() {
  worker.blockingProgress = { ...worker.blockingProgress, countedCurrentSession: false }
}

/** Catch a running countdown up to `now`, ending every session it passed. */
export async function advanceTimer(now: number) {
  if (!worker.timer.running) return
  while (worker.timer.running && worker.anchor) {
    const { next, endedAt } = applyElapsed(worker.timer, worker.anchor, now)
    worker.timer = next
    if (endedAt === null) break
    await endSession(endedAt)
  }
  worker.lastTickAt = now
}

async function endSession(endedAt: number) {
  const completedMode = worker.timer.mode
  if (completedMode === 'work') {
    worker.blockingProgress = completeFocus(worker.blockingProgress, Date.now())
  } else {
    startNewFocusCount()
  }
  notifySessionEnd(completedMode, worker.timer.notificationSetting)
  setTimer(applySessionEnd(worker.timer), endedAt)
  // Only a genuine stop (not add-five/overtime, which keep running on the
  // same task) closes out the segment — a Pomodoro cycle boundary alone
  // shouldn't split one continuous stretch of work into several entries.
  if (!worker.timer.running) await closeSegment(endedAt)
  broadcast({ type: 'SESSION_COMPLETE', state: { ...worker.timer }, completedMode })
}

export function broadcastTick() {
  if (worker.timer.running) broadcast({ type: 'TICK', state: { ...worker.timer } })
}

export async function startTimer() {
  setTimer({ ...worker.timer, running: true })
  if (worker.timer.mode === 'work') await openPinnedSegment()
  else openBreakTabIfEnabled()
}

export async function pauseTimer() {
  setTimer({ ...worker.timer, running: false })
  await closeSegment(Date.now())
}

export async function resetTimer() {
  startNewFocusCount()
  setTimer(applyReset(worker.timer))
  await closeSegment(Date.now())
}

export async function skipTimer() {
  startNewFocusCount()
  setTimer(applySkip(worker.timer))
  await closeSegment(Date.now())
  broadcast({ type: 'SESSION_CHANGE', state: { ...worker.timer } })
}

/** Start a fresh, running focus session (used when a review begins from a break). */
export function startFocusSession() {
  startNewFocusCount()
  const { workDuration } = worker.timer
  setTimer({
    ...worker.timer,
    mode: 'work',
    running: true,
    total: workDuration,
    remaining: workDuration,
  })
  broadcast({ type: 'TICK', state: { ...worker.timer } })
}

export async function updateTimer(payload: Partial<TimerState>) {
  const prev = worker.timer
  let next: TimerState = { ...prev, ...payload }
  let newFocus =
    prev.mode !== next.mode ||
    ('remaining' in payload && next.remaining > 0 && next.remaining !== prev.remaining)

  // If the duration for the currently active (paused) phase changed,
  // resync the countdown to reflect it immediately.
  const activeDurationKey = DURATION_KEY_FOR_MODE[next.mode]
  if (
    !next.running &&
    activeDurationKey in payload &&
    prev[activeDurationKey] !== next[activeDurationKey]
  ) {
    next = { ...next, remaining: next[activeDurationKey], total: next[activeDurationKey] }
    newFocus = true
  }

  if (newFocus) startNewFocusCount()
  setTimer(next)
  if (prev.running && (!next.running || next.mode !== 'work')) await closeSegment(Date.now())
  if (next.running && next.mode === 'work') await openPinnedSegment()
}

export function updateBadge() {
  const { running, mode, remaining } = worker.timer
  if (!running) {
    chrome.action.setBadgeText({ text: '' })
    return
  }
  chrome.action.setBadgeBackgroundColor({ color: BADGE_COLORS[mode] })
  if (remaining < 0) {
    // Overtime — show "+" to signal the session has overrun
    chrome.action.setBadgeText({ text: '+' })
    return
  }
  const m = Math.floor(remaining / 60)
  const s = remaining % 60
  chrome.action.setBadgeText({ text: m > 0 ? `${m}m` : `${s}s` })
}

let ticking: boolean | null = null
let displayTicker: ReturnType<typeof setInterval> | undefined

/**
 * Start or stop the display interval and heartbeat alarm when the running
 * state changes. Re-creating the alarm on every event would reset its period.
 */
export async function syncTicking(onTick: () => void) {
  const { running } = worker.timer
  if (running === ticking) return
  ticking = running
  clearInterval(displayTicker)
  displayTicker = undefined
  if (running) {
    displayTicker = setInterval(onTick, DISPLAY_TICK_MS)
    await chrome.alarms.create(TIMER_ALARM, { periodInMinutes: HEARTBEAT_MINUTES })
  } else {
    await chrome.alarms.clear(TIMER_ALARM)
  }
}
