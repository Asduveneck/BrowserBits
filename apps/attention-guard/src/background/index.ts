import { AttentionGuardController, TRANSITION_ALARM } from './controller'
import type { Message, Response } from '../lib/model'

const controller = new AttentionGuardController()
const ready = controller.initialize()
let pending: Promise<unknown> = Promise.resolve()

function enqueue<T>(operation: () => Promise<T>): Promise<T> {
  const next = pending.then(async () => {
    await ready
    return operation()
  })
  pending = next.catch(() => {})
  return next
}

chrome.runtime.onMessage.addListener(
  (message: Message, sender, sendResponse: (response: Response) => void) => {
    if (!message || typeof message !== 'object' || typeof message.type !== 'string') return false
    void enqueue(async () => {
      switch (message.type) {
        case 'GET_STATUS':
          return controller.status
        case 'SAVE_SETTINGS':
          return controller.saveSettings(message.settings)
        case 'SET_ENABLED':
          return controller.setEnabled(message.enabled)
        case 'START_DEEP_WORK':
          return controller.startDeepWork(message.durationMinutes)
        case 'STOP_DEEP_WORK':
          return controller.stopDeepWork()
        case 'TEMPORARILY_ALLOW':
          return controller.temporarilyAllow(message.ruleId, message.durationMinutes)
        case 'INSPECT_BLOCKED_URL':
          return controller.inspectBlocked(sender, message.url)
        case 'CONTINUE_BLOCKED_URL':
          return controller.continueBlocked(sender, message.url, message.durationMinutes)
      }
    })
      .then((result) => {
        if ('status' in result) {
          sendResponse({ ok: true, status: result.status, blockedRuleId: result.blockedRuleId })
        } else {
          sendResponse({ ok: true, status: result })
        }
      })
      .catch((error) =>
        sendResponse({ ok: false, error: error instanceof Error ? error.message : String(error) }),
      )
    return true
  },
)

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === TRANSITION_ALARM) void enqueue(() => controller.sync())
})

chrome.permissions.onAdded.addListener(() => void enqueue(() => controller.sync()))
chrome.permissions.onRemoved.addListener(() => void enqueue(() => controller.sync()))
chrome.runtime.onStartup.addListener(() => void enqueue(() => controller.sync()))
