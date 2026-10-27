import { describe, expect, it } from 'vitest'
import { BACKUP_DEFAULTS, parseBackup } from './backup'

function fixture() {
  return structuredClone({
    format: 'focus-flow-backup',
    version: 1,
    schemaVersion: 1,
    exportedAt: '2026-10-27T00:00:00.000Z',
    data: BACKUP_DEFAULTS,
  })
}
describe('portable backups', () => {
  it('round trips all durable defaults without accepting runtime keys', () => {
    const input = fixture()
    Object.assign(input.data, { timerAnchor: { at: 1 }, schemaVersion: 99 })
    const parsed = parseBackup(JSON.parse(JSON.stringify(input)), 1)
    expect(parsed.data).toEqual(BACKUP_DEFAULTS)
  })
  it('preserves tasks, delegation and historical activity without requiring live tasks', () => {
    const input = fixture()
    Object.assign(input.data, {
      tasks: [
        {
          id: 'a',
          text: 'Task',
          checked: false,
          depth: 0,
          delegation: { status: 'delegated', assignee: 'AI', startedAt: 10 },
        },
      ],
      pinnedTaskId: 'a',
      workSessions: [
        {
          id: 's',
          taskId: 'deleted',
          taskLabel: 'Old task',
          taskPath: ['Old task'],
          ancestorTaskIds: [],
          kind: 'review',
          startedAt: 10,
          endedAt: 20,
        },
      ],
    })
    expect(parseBackup(input, 1).data).toEqual(input.data)
  })
  it.each([
    (f: ReturnType<typeof fixture>) => {
      f.version = 2
    },
    (f: ReturnType<typeof fixture>) => {
      f.schemaVersion = 2
    },
    (f: ReturnType<typeof fixture>) => {
      Object.assign(f.data, { tasks: null })
    },
    (f: ReturnType<typeof fixture>) => {
      Object.assign(f.data, { pinnedTaskId: 'missing' })
    },
    (f: ReturnType<typeof fixture>) => {
      Object.assign(f.data, {
        workSessions: [
          {
            id: 's',
            taskId: 'a',
            taskLabel: 'a',
            taskPath: [],
            ancestorTaskIds: [],
            kind: 'work',
            startedAt: 20,
            endedAt: 10,
          },
        ],
      })
    },
    (f: ReturnType<typeof fixture>) => {
      f.data.timerState.workDuration = -1
    },
    (f: ReturnType<typeof fixture>) => {
      f.data.blockingSettings.bypassMinutes = 0
    },
    (f: ReturnType<typeof fixture>) => {
      Object.assign(f.data, { themePreference: 'invalid' })
    },
  ])('rejects malformed data before restoring', (mutate) => {
    const input = fixture()
    mutate(input)
    expect(() => parseBackup(input, 1)).toThrow()
  })
})
