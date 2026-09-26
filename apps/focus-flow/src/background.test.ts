import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import type { BgMessage, Task, WorkSession, DelegationSession } from './types'
let data: Record<string, unknown>
let listener: (msg: BgMessage, sender: object, respond: (r: unknown) => void) => void
let storageListener: (changes: Record<string, { newValue: unknown }>, area: string) => void
const tasks: Task[] = ['A', 'B', 'C'].map((id) => ({ id, text: id, depth: 0, checked: false }))
async function send(msg: BgMessage) {
  return new Promise((resolve) => listener(msg, {}, resolve))
}
const sessions = () => data.workSessions as WorkSession[]
const delegations = () => data.delegationSessions as DelegationSession[]
async function pin(id: string) {
  data.pinnedTaskId = id
  storageListener({ pinnedTaskId: { newValue: id } }, 'local')
  await Promise.resolve()
}
beforeEach(async () => {
  vi.resetModules()
  vi.useFakeTimers()
  vi.setSystemTime(100000)
  data = { tasks: structuredClone(tasks), pinnedTaskId: 'A' }
  vi.stubGlobal('chrome', {
    storage: {
      local: {
        get: vi.fn(async (keys: string | string[]) =>
          Object.fromEntries(
            (Array.isArray(keys) ? keys : [keys]).map((k) => [k, structuredClone(data[k])]),
          ),
        ),
        set: vi.fn((patch: Record<string, unknown>) => {
          Object.assign(data, structuredClone(patch))
          return Promise.resolve()
        }),
      },
      onChanged: {
        addListener: (fn: typeof storageListener) => {
          storageListener = fn
        },
      },
    },
    runtime: {
      onMessage: {
        addListener: (fn: typeof listener) => {
          listener = fn
        },
      },
      sendMessage: vi.fn(async () => {}),
    },
    commands: { onCommand: { addListener: vi.fn() } },
    windows: { onRemoved: { addListener: vi.fn() } },
    action: { setBadgeText: vi.fn(), setBadgeBackgroundColor: vi.fn() },
    alarms: { onAlarm: { addListener: vi.fn() }, create: vi.fn(), clear: vi.fn() },
    notifications: { create: vi.fn() },
  })
  await import('./background')
  await send({ type: 'GET_STATE' })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
it('tracks work → review → return and overlapping delegated elapsed time', async () => {
  await send({ type: 'START' })
  vi.setSystemTime(160000)
  await send({ type: 'DELEGATE', taskId: 'B', assignee: 'AI' })
  const active = structuredClone(data.activeWorkSegment)
  // Checking is local UI expansion; a state read makes no tracking changes.
  await send({ type: 'GET_STATE' })
  expect(data.activeWorkSegment).toEqual(active)
  vi.setSystemTime(220000)
  await send({ type: 'START_REVIEW', taskId: 'B' })
  vi.setSystemTime(280000)
  await send({ type: 'END_REVIEW' })
  vi.setSystemTime(340000)
  await send({ type: 'END_DELEGATION', taskId: 'B' })
  await send({ type: 'PAUSE' })
  expect(sessions().map((s) => [s.taskId, s.kind, s.startedAt, s.endedAt])).toEqual([
    ['A', 'work', 100000, 220000],
    ['B', 'review', 220000, 280000],
    ['A', 'work', 280000, 340000],
  ])
  expect(delegations()[0]).toMatchObject({ taskId: 'B', startedAt: 160000, endedAt: 340000 })
})
it('supports multiple delegations and closes a pinned segment on delegation', async () => {
  await send({ type: 'START' })
  vi.setSystemTime(160000)
  await send({ type: 'DELEGATE', taskId: 'A', assignee: '' })
  await send({ type: 'DELEGATE', taskId: 'B', assignee: 'Agent' })
  expect(data.activeWorkSegment).toBeNull()
  expect(sessions()).toHaveLength(1)
  expect((data.tasks as Task[]).filter((t) => t.delegation)).toHaveLength(2)
  await send({ type: 'END_DELEGATION', taskId: 'B', resume: true })
  expect(data.activeWorkSegment).toMatchObject({ taskId: 'B', kind: 'work' })
  expect(delegations()).toHaveLength(1)
})
it('pauses review, resumes it, and closes on a pin change', async () => {
  await send({ type: 'DELEGATE', taskId: 'B', assignee: 'AI' })
  await send({ type: 'START' })
  vi.setSystemTime(160000)
  await send({ type: 'START_REVIEW', taskId: 'B' })
  vi.setSystemTime(220000)
  await send({ type: 'PAUSE' })
  expect(data.activeWorkSegment).toBeNull()
  expect(sessions().at(-1)?.kind).toBe('review')
  await send({ type: 'START' })
  expect(data.activeWorkSegment).toMatchObject({ kind: 'review' })
  await pin('C')
  expect(data.reviewState).toBeNull()
  expect(data.activeWorkSegment).toMatchObject({ taskId: 'C', kind: 'work' })
})
it.each(['complete', 'delete', 'clear'])('preserves delegation history on %s', async (action) => {
  await send({ type: 'DELEGATE', taskId: 'B', assignee: 'AI' })
  vi.setSystemTime(160000)
  const next =
    action === 'clear'
      ? []
      : (data.tasks as Task[])
          .filter((t) => action !== 'delete' || t.id !== 'B')
          .map((t) => (action === 'complete' && t.id === 'B' ? { ...t, checked: true } : t))
  await send({ type: 'SET_TASKS', tasks: next })
  expect(delegations()[0]).toMatchObject({ taskId: 'B', taskPath: ['B'], endedAt: 160000 })
  expect((data.tasks as Task[]).some((t) => t.id === 'B' && t.delegation)).toBe(false)
})
it('does not count break time and offers an explicit Focus transition', async () => {
  await send({ type: 'DELEGATE', taskId: 'B', assignee: 'AI' })
  await send({ type: 'SET_TIMER', payload: { mode: 'short_break' } })
  await send({ type: 'START' })
  await send({ type: 'START_REVIEW', taskId: 'B' })
  expect(data.activeWorkSegment).toBeUndefined()
  await send({ type: 'START_REVIEW', taskId: 'B', startFocus: true })
  expect(data.activeWorkSegment).toMatchObject({ kind: 'review', startedAt: 100000 })
})
it('recovers personal time at last tick while keeping delegation open', async () => {
  await send({ type: 'DELEGATE', taskId: 'B', assignee: 'AI' })
  await send({ type: 'START' })
  data.lastTickAt = 120000
  vi.setSystemTime(900000)
  vi.resetModules()
  await import('./background')
  await send({ type: 'GET_STATE' })
  expect(sessions()[0]).toMatchObject({ startedAt: 100000, endedAt: 120000 })
  expect((data.tasks as Task[]).find((t) => t.id === 'B')?.delegation?.startedAt).toBe(100000)
  expect(data.activeWorkSegment).toBeNull()
})

it('updates a closed personal activity through the background worker', async () => {
  await send({ type: 'START' })
  vi.setSystemTime(160000)
  await send({ type: 'PAUSE' })
  const session = sessions()[0]

  await send({
    type: 'UPDATE_WORK_SESSION',
    session: {
      ...session,
      taskId: 'B',
      taskLabel: 'B',
      taskPath: ['B'],
      kind: 'review',
      startedAt: 110000,
      endedAt: 150000,
    },
  })

  expect(sessions()[0]).toMatchObject({
    id: session.id,
    taskId: 'B',
    kind: 'review',
    startedAt: 110000,
    endedAt: 150000,
  })
})

it('updates a completed delegation through the background worker', async () => {
  await send({ type: 'DELEGATE', taskId: 'B', assignee: 'AI' })
  vi.setSystemTime(160000)
  await send({ type: 'END_DELEGATION', taskId: 'B' })
  const session = delegations()[0]

  await send({
    type: 'UPDATE_DELEGATION_SESSION',
    session: {
      ...session,
      assignee: 'Agent',
      startedAt: 110000,
      endedAt: 150000,
    },
  })

  expect(delegations()[0]).toMatchObject({
    id: session.id,
    assignee: 'Agent',
    startedAt: 110000,
    endedAt: 150000,
  })
})

it('promotes parking items to the bottom without disturbing active work or delegation', async () => {
  await send({ type: 'START' })
  await send({ type: 'DELEGATE', taskId: 'B', assignee: 'AI' })
  const active = structuredClone(data.activeWorkSegment)
  await send({ type: 'PARKING_ADD', text: ' Later ' })
  const items = data.parkingItems as { id: string; text: string }[]
  expect(items[0].text).toBe('Later')
  await send({ type: 'PARKING_PROMOTE', id: items[0].id })
  const updated = data.tasks as Task[]
  expect(updated.at(-1)).toMatchObject({ text: 'Later', depth: 0, checked: false })
  expect(updated[1].delegation?.assignee).toBe('AI')
  expect(data.activeWorkSegment).toEqual(active)
  expect(data.parkingItems).toEqual([])
  await send({ type: 'PARKING_PROMOTE', id: items[0].id })
  expect(data.tasks).toHaveLength(4)
})
