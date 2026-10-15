// Personal work segments, delegation, and review tracking.
//
// A WorkSession is a closed span of time worked on one task. Only time spent
// with the timer actually running in 'work' mode counts — breaks aren't
// logged. Task changes are routed through this worker so records close
// before tasks disappear.
import type {
  ActivityKind,
  DelegationSession,
  PinAdvanceBehavior,
  ReviewState,
  Task,
  WorkSession,
} from '../types'
import { normalizeSession, taskSnapshot } from '../lib/activity'
import { nextPinCandidate } from '../lib/taskTree'
import { worker } from './state'

let workSessions: WorkSession[] = []
let activeSegment: { taskId: string; startedAt: number; kind: ActivityKind } | null = null
let delegationSessions: DelegationSession[] = []
let reviewState: ReviewState | null = null
let pinnedTaskId: string | null = null
// Mirrors the 'tasks' storage key so closeSegment can snapshot a task's
// current name without an async storage read on every close.
let cachedTasks: Task[] = []

export function getTasks(): Task[] {
  return cachedTasks
}

function saveActivity() {
  return chrome.storage.local.set({
    workSessions,
    activeWorkSegment: activeSegment,
    delegationSessions,
    reviewState,
  })
}

/** Load after the timer so a segment left open by a stopped worker can be reconciled. */
export async function loadActivity() {
  const data = await chrome.storage.local.get([
    'workSessions',
    'activeWorkSegment',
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
  cachedTasks = data.tasks ?? []

  // If the timer did not resume, close the segment at the last confirmed tick
  // rather than "now", bounding the inaccuracy to the gap since that tick.
  if (activeSegment && !worker.timer.running) await closeSegment(worker.lastTickAt)
}

async function openSegment(taskId: string | null) {
  const { timer } = worker
  if (!taskId || activeSegment || !timer.running || timer.mode !== 'work') return
  const task = cachedTasks.find((t) => t.id === taskId)
  if (!task || task.checked || (task.delegation && reviewState?.taskId !== taskId)) return
  activeSegment = {
    taskId,
    startedAt: Date.now(),
    kind: reviewState?.taskId === taskId ? 'review' : 'work',
  }
  worker.lastTickAt = activeSegment.startedAt
  await saveActivity()
}

export function openPinnedSegment() {
  return openSegment(pinnedTaskId)
}

export async function closeSegment(endedAt: number) {
  if (!activeSegment) return
  workSessions.push({
    id: crypto.randomUUID(),
    taskId: activeSegment.taskId,
    ...taskSnapshot(cachedTasks, activeSegment.taskId),
    kind: activeSegment.kind ?? 'work',
    startedAt: activeSegment.startedAt,
    endedAt: Math.max(endedAt, activeSegment.startedAt),
  })
  activeSegment = null
  await saveActivity()
}

function finishDelegation(task: Task, now: number) {
  if (!task.delegation) return
  delegationSessions.push({
    id: crypto.randomUUID(),
    taskId: task.id,
    ...taskSnapshot(cachedTasks, task.id),
    assignee: task.delegation.assignee,
    startedAt: task.delegation.startedAt,
    endedAt: Math.max(now, task.delegation.startedAt),
  })
}

async function changePin(id: string | null) {
  await closeSegment(Date.now())
  pinnedTaskId = id
  await chrome.storage.local.set({ pinnedTaskId: id })
  await openSegment(id)
  await saveActivity()
}

/** Pin chosen by the user. The worker is the only writer of `pinnedTaskId`. */
export async function setPin(id: string | null) {
  if (pinnedTaskId === id) return
  reviewState = null
  await changePin(id)
}

/** Unpin a deleted task; on completion, unpin or auto-advance per the user's setting. */
async function followPinnedTask() {
  if (!pinnedTaskId) return
  const task = cachedTasks.find((t) => t.id === pinnedTaskId)
  if (task && !task.checked) return
  let nextId: string | null = null
  if (task) {
    const { pinAdvanceBehavior } = await chrome.storage.local.get('pinAdvanceBehavior')
    if ((pinAdvanceBehavior as PinAdvanceBehavior | undefined) === 'auto-advance')
      nextId = nextPinCandidate(cachedTasks, task.id)
  }
  await changePin(nextId)
}

export async function applyTasks(next: Task[]) {
  const now = Date.now()
  for (const old of cachedTasks) {
    const task = next.find((t) => t.id === old.id)
    if (old.delegation && (!task || task.checked)) finishDelegation(old, now)
    if (activeSegment?.taskId === old.id && (!task || task.checked)) await closeSegment(now)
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
    await changePin(back?.id ?? null)
  }
  await followPinnedTask()
}

export async function setTasks(tasks: Task[]) {
  await applyTasks(tasks)
  await chrome.storage.local.set({
    tasks: cachedTasks,
    workSessions,
    delegationSessions,
    activeWorkSegment: activeSegment,
    reviewState,
  })
}

export async function delegate(taskId: string, assignee: string) {
  const task = cachedTasks.find((t) => t.id === taskId)
  if (!task || task.checked || task.delegation) return
  if (activeSegment?.taskId === task.id) await closeSegment(Date.now())
  task.delegation = {
    status: 'delegated',
    assignee: assignee.trim() || 'AI',
    startedAt: Date.now(),
  }
  await chrome.storage.local.set({ tasks: cachedTasks })
}

export async function endDelegation(taskId: string, resume = false) {
  const task = cachedTasks.find((t) => t.id === taskId)
  if (!task?.delegation) return
  finishDelegation(task, Date.now())
  delete task.delegation
  await chrome.storage.local.set({ tasks: cachedTasks, delegationSessions })
  await saveActivity()
  if (resume) {
    reviewState = null
    await changePin(task.id)
  }
}

export function isDelegated(taskId: string): boolean {
  return Boolean(cachedTasks.find((t) => t.id === taskId)?.delegation)
}

/** Review a delegated task, remembering the pin to return to afterwards. */
export async function startReview(taskId: string) {
  if (reviewState?.taskId !== taskId) {
    await closeSegment(Date.now())
    reviewState = {
      taskId,
      returnTaskId: reviewState?.returnTaskId ?? (pinnedTaskId === taskId ? null : pinnedTaskId),
    }
    await changePin(taskId)
  }
  await openSegment(taskId)
}

export async function endReview() {
  const back = cachedTasks.find(
    (t) => t.id === reviewState?.returnTaskId && !t.checked && !t.delegation,
  )
  await closeSegment(Date.now())
  reviewState = null
  await changePin(back?.id ?? null)
}

export async function clearActivityHistory() {
  workSessions = []
  delegationSessions = []
  await saveActivity()
}

export async function deleteWorkSession(id: string) {
  workSessions = workSessions.filter((s) => s.id !== id)
  await saveActivity()
}

export async function updateWorkSession(session: WorkSession) {
  workSessions = workSessions.map((s) => (s.id === session.id ? normalizeSession(session) : s))
  await saveActivity()
}

export async function deleteDelegationSession(id: string) {
  delegationSessions = delegationSessions.filter((s) => s.id !== id)
  await saveActivity()
}

export async function updateDelegationSession(session: DelegationSession) {
  delegationSessions = delegationSessions.map((s) => (s.id === session.id ? session : s))
  await saveActivity()
}
