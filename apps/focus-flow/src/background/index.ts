// background.ts  (compiled to background.js)
import type {
  TimerState,
  BgMessage,
  TimerMode,
  WorkSession,
  Task,
  HealthyBreakSettings,
} from '../types'
import { applyTick, applySessionEnd } from './timer-logic'
import { BlockingController, BLOCKING_ALARM, BLOCKING_RECHECK } from './blocking'
import { completeFocus, readProgress } from '../lib/blocking'
import type { BlockingProgress } from '../lib/blocking'
import { normalizeSession, taskSnapshot } from '../lib/activity'
import type { ActivityKind, DelegationSession, ReviewState } from '../types'
import { DEFAULT_HEALTHY_BREAK_SETTINGS, normalizeHealthyBreakSettings } from '../lib/healthyBreaks'

function uid() {
  return Math.random().toString(36).slice(2, 10)
}
import './parking'
import { applyParkingAction } from '../lib/parking'
import type { ParkingItem } from '../types'

let parkingPending = Promise.resolve()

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
let healthyBreakSettings: HealthyBreakSettings = { ...DEFAULT_HEALTHY_BREAK_SETTINGS }
let detachedWindowId: number | null = null
let blockingProgress: BlockingProgress = readProgress(undefined, Date.now())
const blocker = new BlockingController(() => ({ timer: state, progress: blockingProgress }))
let eventPending: Promise<unknown> = Promise.resolve()
function enqueue<T>(operation: () => Promise<T> | T): Promise<T> {
  const next = eventPending.then(async () => {
    await ready
    const before = JSON.stringify(blockingProgress)
    blockingProgress = readProgress(blockingProgress, Date.now())
    if (before !== JSON.stringify(blockingProgress)) {
      await saveState()
      await blocker.sync()
    }
    return operation()
  })
  eventPending = next.catch(() => {})
  return next
}

// ── Work session tracking ────────────────────────────────────────────────────
// A WorkSession is a closed span of time worked on one task. Only time spent
// with the timer actually running in 'work' mode counts — breaks aren't
// logged. `lastTickAt` records the last confirmed-alive tick so that if the
// service worker is killed mid-session (it can be terminated at any time),
// the orphaned segment is closed using that timestamp on the next load
// instead of "now", bounding the inaccuracy to the gap since the last tick
// rather than however long the extension stayed closed.
let workSessions: WorkSession[] = []
let activeSegment: { taskId: string; startedAt: number; kind: ActivityKind } | null = null
let delegationSessions: DelegationSession[] = []
let reviewState: ReviewState | null = null
let pinnedTaskId: string | null = null
let lastTickAt: number = Date.now()
// Mirrors the 'tasks' storage key so closeSegment can snapshot a task's
// current name without an async storage read on every close.
let cachedTasks: Task[] = []

function saveWorkSessions() {
  chrome.storage.local.set({
    workSessions,
    activeWorkSegment: activeSegment,
    delegationSessions,
    reviewState,
  })
}

function openSegment(taskId: string | null) {
  if (!taskId || activeSegment || !state.running || state.mode !== 'work') return
  const task = cachedTasks.find((t) => t.id === taskId)
  if (!task || task.checked || (task.delegation && reviewState?.taskId !== taskId)) return
  activeSegment = {
    taskId,
    startedAt: Date.now(),
    kind: reviewState?.taskId === taskId ? 'review' : 'work',
  }
  lastTickAt = activeSegment.startedAt
  saveState()
  saveWorkSessions()
}

function closeSegment(endedAt: number) {
  if (!activeSegment) return
  workSessions.push({
    id: uid(),
    taskId: activeSegment.taskId,
    ...taskSnapshot(cachedTasks, activeSegment.taskId),
    kind: activeSegment.kind ?? 'work',
    startedAt: activeSegment.startedAt,
    endedAt: Math.max(endedAt, activeSegment.startedAt),
  })
  activeSegment = null
  saveWorkSessions()
}

async function loadWorkSessions() {
  const data = await chrome.storage.local.get([
    'workSessions',
    'activeWorkSegment',
    'lastTickAt',
    'tasks',
    'delegationSessions',
    'reviewState',
    'pinnedTaskId',
  ])
  workSessions = (data.workSessions ?? []).map(normalizeSession)
  delegationSessions = data.delegationSessions ?? []
  reviewState = data.reviewState ?? null
  pinnedTaskId = data.pinnedTaskId ?? null
  activeSegment = data.activeWorkSegment ?? null
  lastTickAt = data.lastTickAt ?? Date.now()
  cachedTasks = data.tasks ?? []

  // Reconcile a segment left open by a service-worker restart.
  if (activeSegment) {
    closeSegment(lastTickAt)
  }
}

// Task changes are routed through this worker so records close before tasks disappear.
function finishDelegation(task: Task, now: number) {
  if (!task.delegation) return
  delegationSessions.push({
    id: uid(),
    taskId: task.id,
    ...taskSnapshot(cachedTasks, task.id),
    assignee: task.delegation.assignee,
    startedAt: task.delegation.startedAt,
    endedAt: Math.max(now, task.delegation.startedAt),
  })
}
function changePin(id: string | null) {
  closeSegment(Date.now())
  pinnedTaskId = id
  chrome.storage.local.set({ pinnedTaskId: id })
  openSegment(id)
  saveWorkSessions()
}
function applyTasks(next: Task[]) {
  for (const old of cachedTasks) {
    const task = next.find((t) => t.id === old.id)
    if (old.delegation && (!task || task.checked)) finishDelegation(old, Date.now())
    if (activeSegment?.taskId === old.id && (!task || task.checked)) closeSegment(Date.now())
  }
  cachedTasks = next.map((t) => ({
    ...t,
    delegation: t.checked ? undefined : cachedTasks.find((old) => old.id === t.id)?.delegation,
  }))
  if (reviewState && !cachedTasks.some((t) => t.id === reviewState?.taskId && !t.checked)) {
    const back = cachedTasks.find(
      (t) => t.id === reviewState?.returnTaskId && !t.checked && !t.delegation,
    )
    reviewState = null
    changePin(back?.id ?? null)
  }
}
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return
  void enqueue(() => {
    if (changes.pinnedTaskId && pinnedTaskId !== (changes.pinnedTaskId.newValue ?? null)) {
      reviewState = null
      changePin(changes.pinnedTaskId.newValue ?? null)
    }
  })
})

// ── Persistence ─────────────────────────────────────────────────────────────
function saveState() {
  return chrome.storage.local.set({ timerState: state, lastTickAt, blockingProgress })
}

async function loadState() {
  const data = await chrome.storage.local.get([
    'timerState',
    'healthyBreakSettings',
    'blockingProgress',
  ])
  if (data.timerState) {
    state = { ...DEFAULT_STATE, ...data.timerState, running: false }
  }
  blockingProgress = readProgress(data.blockingProgress, Date.now())
  healthyBreakSettings = normalizeHealthyBreakSettings(data.healthyBreakSettings)
  updateBadge()
}

const ready = (async () => {
  await loadState()
  await loadWorkSessions()
  await saveState()
  try {
    await blocker.initialize()
  } catch (error) {
    blocker.error = String(error)
    await chrome.alarms.create(BLOCKING_RECHECK, { periodInMinutes: 1 })
  }
})()

// ── Detached window ──────────────────────────────────────────────────────────
chrome.windows.onRemoved.addListener((wid) => {
  if (wid === detachedWindowId) detachedWindowId = null
})

function openDetached(cb?: (id: number) => void) {
  chrome.windows.create(
    { url: chrome.runtime.getURL('index.html'), type: 'popup', width: 420, height: 600 },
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

async function playBreakSound() {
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
    silent: level === 'quiet',
  })
  if (level === 'loud') void playBreakSound()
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

// ── Alarm tick ───────────────────────────────────────────────────────────────
chrome.alarms.onAlarm.addListener((alarm) => {
  void enqueue(async () => {
    if (alarm.name === BLOCKING_ALARM || alarm.name === BLOCKING_RECHECK) {
      await blocker.sync()
      return
    }
    if (alarm.name !== 'timerTick' || !state.running) return
    const { next, sessionEnded } = applyTick(state)
    state = next
    lastTickAt = Date.now()
    updateBadge()
    if (sessionEnded) {
      handleSessionEnd()
      await saveState()
      await blocker.sync()
    } else {
      await saveState()
      broadcast({ type: 'TICK', state: { ...state } })
    }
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

function handleSessionEnd() {
  const completedMode = state.mode
  const isWork = completedMode === 'work'
  if (isWork) blockingProgress = completeFocus(blockingProgress, Date.now())
  else blockingProgress = { ...blockingProgress, countedCurrentSession: false }

  // Notify first (before state mutates so notificationSetting is still readable)
  if (isWork) {
    maybeNotify('Focus session complete!', "Great work. Take a break when you're ready.")
  } else {
    if (healthyBreakSettings.enabled) notifyBreakEnd()
    else maybeNotify('Break over!', 'Ready for the next focus session?')
  }

  state = applySessionEnd(state)

  // If timer stopped, clear the alarm
  if (!state.running) {
    chrome.alarms.clear('timerTick')
    // Only a genuine stop (not add-five/overtime, which keep running on the
    // same task) closes out the session — a Pomodoro cycle boundary alone
    // shouldn't split one continuous stretch of work into several entries.
    closeSegment(Date.now())
  }

  saveState()
  // SESSION_COMPLETE signals a natural session end (not a skip or manual change)
  broadcast({ type: 'SESSION_COMPLETE', state: { ...state }, completedMode })
  updateBadge()
}

function broadcast(msg: object) {
  chrome.runtime.sendMessage(msg).catch(() => {})
}

// ── Message handler ──────────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((msg: BgMessage, sender, respond: (r: unknown) => void) => {
  // Pushes and offscreen messages have their own consumers.
  if (
    !msg ||
    typeof msg.type !== 'string' ||
    ['TICK', 'SESSION_CHANGE', 'SESSION_COMPLETE', 'BLOCKING_STATUS'].includes(msg.type)
  )
    return false
  void enqueue(async () => {
    if (
      [
        'GET_BLOCKING_STATUS',
        'SET_BLOCKING_SETTINGS',
        'RESET_BLOCKING_PROGRESS',
        'EVALUATE_BLOCKED_URL',
        'CONTINUE_BLOCKED_URL',
      ].includes(msg.type)
    ) {
      if (sender.id !== chrome.runtime.id || !sender.url?.startsWith(chrome.runtime.getURL('')))
        throw new Error('Blocking controls require a Focus Flow page')
      if (msg.type === 'SET_BLOCKING_SETTINGS') await blocker.save(msg.settings)
      if (msg.type === 'RESET_BLOCKING_PROGRESS') {
        blockingProgress = { ...blockingProgress, completed: 0 }
        await saveState()
      }
      await blocker.sync()
      if (msg.type === 'CONTINUE_BLOCKED_URL') await blocker.continue(sender, msg.url)
      const blocked =
        msg.type === 'EVALUATE_BLOCKED_URL' ? await blocker.inspect(sender, msg.url) : undefined
      respond({ ok: true, status: blocker.status, blocked })
      return
    }
    const before = JSON.stringify({
      running: state.running,
      mode: state.mode,
      progress: blockingProgress,
    })
    let response: unknown
    const sendResponse = (value: unknown) => {
      response = value
    }

    switch (msg.type) {
      case 'PARKING_ADD':
      case 'PARKING_EDIT':
      case 'PARKING_DELETE':
      case 'PARKING_PROMOTE':
        parkingPending = parkingPending
          .then(async () => {
            const saved = await chrome.storage.local.get('parkingItems')
            const next = applyParkingAction(
              (saved.parkingItems as ParkingItem[] | undefined) ?? [],
              cachedTasks,
              msg,
              crypto.randomUUID(),
            )
            if (next.tasks) applyTasks(next.tasks)
            await chrome.storage.local.set(next.tasks ? { ...next, tasks: cachedTasks } : next)
            respond({ ok: true })
          })
          .catch(() => respond({ ok: false }))
        return

      case 'SET_TASKS':
        applyTasks(msg.tasks)
        chrome.storage.local.set({
          tasks: cachedTasks,
          workSessions,
          delegationSessions,
          activeWorkSegment: activeSegment,
          reviewState,
        })
        sendResponse({})
        break
      case 'DELEGATE': {
        const task = cachedTasks.find((t) => t.id === msg.taskId)
        if (task && !task.checked && !task.delegation) {
          if (activeSegment?.taskId === task.id) closeSegment(Date.now())
          task.delegation = {
            status: 'delegated',
            assignee: msg.assignee.trim() || 'AI',
            startedAt: Date.now(),
          }
          chrome.storage.local.set({ tasks: cachedTasks })
        }
        sendResponse({})
        break
      }
      case 'END_DELEGATION': {
        const task = cachedTasks.find((t) => t.id === msg.taskId)
        if (task?.delegation) {
          finishDelegation(task, Date.now())
          delete task.delegation
          chrome.storage.local.set({ tasks: cachedTasks, delegationSessions })
          saveWorkSessions()
          if (msg.resume) {
            reviewState = null
            changePin(task.id)
          }
        }
        sendResponse({})
        break
      }
      case 'START_REVIEW': {
        const task = cachedTasks.find((t) => t.id === msg.taskId)
        if (!task?.delegation || (state.mode !== 'work' && !msg.startFocus)) {
          sendResponse({})
          break
        }
        if (msg.startFocus) {
          blockingProgress = { ...blockingProgress, countedCurrentSession: false }
          state = {
            ...state,
            mode: 'work',
            running: true,
            total: state.workDuration,
            remaining: state.workDuration,
          }
          chrome.alarms.create('timerTick', { periodInMinutes: 1 / 60 })
          saveState()
          updateBadge()
          broadcast({ type: 'TICK', state: { ...state } })
        }
        if (reviewState?.taskId !== task.id) {
          closeSegment(Date.now())
          reviewState = {
            taskId: task.id,
            returnTaskId:
              reviewState?.returnTaskId ?? (pinnedTaskId === task.id ? null : pinnedTaskId),
          }
          changePin(task.id)
        }
        openSegment(task.id)
        sendResponse({})
        break
      }
      case 'END_REVIEW': {
        const back = cachedTasks.find(
          (t) => t.id === reviewState?.returnTaskId && !t.checked && !t.delegation,
        )
        closeSegment(Date.now())
        reviewState = null
        changePin(back?.id ?? null)
        sendResponse({})
        break
      }
      case 'GET_STATE':
        sendResponse({ state: { ...state } })
        break

      case 'GET_HEALTHY_BREAK_SETTINGS':
        sendResponse({ settings: healthyBreakSettings })
        break

      case 'SET_HEALTHY_BREAK_SETTINGS':
        healthyBreakSettings = normalizeHealthyBreakSettings({
          ...healthyBreakSettings,
          ...msg.payload,
        })
        chrome.storage.local.set({ healthyBreakSettings })
        sendResponse({ settings: healthyBreakSettings })
        break

      case 'PLAY_BREAK_SOUND':
        sendResponse({})
        break

      case 'GET_WINDOW_ID':
        sendResponse({ windowId: detachedWindowId })
        break

      case 'OPEN_WINDOW':
        if (detachedWindowId !== null) {
          chrome.windows.get(detachedWindowId, (win) => {
            if (chrome.runtime.lastError || !win) {
              detachedWindowId = null
              openDetached((id) => respond({ windowId: id }))
            } else {
              chrome.windows.update(detachedWindowId!, { focused: true })
              respond({ windowId: detachedWindowId })
            }
          })
        } else {
          openDetached((id) => respond({ windowId: id }))
        }
        return true // async

      case 'START':
        state.running = true
        chrome.alarms.create('timerTick', { periodInMinutes: 1 / 60 })
        if (state.mode === 'work') {
          openSegment(pinnedTaskId)
        }
        updateBadge()
        saveState()
        if (
          state.mode !== 'work' &&
          healthyBreakSettings.enabled &&
          healthyBreakSettings.openBreakTab
        ) {
          void openBreakTab()
        }
        sendResponse({ state: { ...state } })
        break

      case 'PAUSE':
        state.running = false
        chrome.alarms.clear('timerTick')
        closeSegment(Date.now())
        updateBadge()
        saveState()
        sendResponse({ state: { ...state } })
        break

      case 'RESET':
        blockingProgress = { ...blockingProgress, countedCurrentSession: false }
        state.running = false
        chrome.alarms.clear('timerTick')
        closeSegment(Date.now())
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
        blockingProgress = { ...blockingProgress, countedCurrentSession: false }
        state.running = false
        chrome.alarms.clear('timerTick')
        closeSegment(Date.now())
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
        if (
          prev.mode !== state.mode ||
          ('remaining' in msg.payload && state.remaining > 0 && state.remaining !== prev.remaining)
        ) {
          blockingProgress = { ...blockingProgress, countedCurrentSession: false }
        }
        if (prev.running && (!state.running || state.mode !== 'work')) closeSegment(Date.now())
        if (state.running && state.mode === 'work') openSegment(pinnedTaskId)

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
          blockingProgress = { ...blockingProgress, countedCurrentSession: false }
        }

        saveState()
        sendResponse({ state: { ...state } })
        break
      }

      case 'CLEAR_ACTIVITY_HISTORY':
        workSessions = []
        delegationSessions = []
        saveWorkSessions()
        sendResponse({})
        break

      case 'DELETE_WORK_SESSION':
        workSessions = workSessions.filter((s) => s.id !== msg.id)
        saveWorkSessions()
        sendResponse({})
        break

      case 'UPDATE_WORK_SESSION':
        workSessions = workSessions.map((session) =>
          session.id === msg.session.id ? normalizeSession(msg.session) : session,
        )
        saveWorkSessions()
        sendResponse({})
        break

      case 'DELETE_DELEGATION_SESSION':
        delegationSessions = delegationSessions.filter((session) => session.id !== msg.id)
        saveWorkSessions()
        sendResponse({})
        break

      case 'UPDATE_DELEGATION_SESSION':
        delegationSessions = delegationSessions.map((session) =>
          session.id === msg.session.id ? msg.session : session,
        )
        saveWorkSessions()
        sendResponse({})
        break
    }
    await saveState()
    if (
      before !==
      JSON.stringify({ running: state.running, mode: state.mode, progress: blockingProgress })
    )
      await blocker.sync()
    if (response !== undefined) respond(response)
  }).catch((error: unknown) =>
    respond({ ok: false, error: error instanceof Error ? error.message : String(error) }),
  )
  return true
})
