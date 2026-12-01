import { exportBackup, restoreBackup } from './backup'
// Routes runtime messages from Focus Flow pages to the worker modules.
// Always called through the background event queue.
import type { BgMessage } from '../types'
import type { BlockingMessage } from '../lib/blocking'
import * as activity from './activity'
import { getHealthyBreakSettings, updateHealthyBreakSettings } from './alerts'
import { applyParkingMessage } from './parking'
import { blocker, worker } from './state'
import * as timer from './timer'
import { getDetachedWindowId, openBackupWindow, openDetachedWindow } from './window'

/** Pushes from the worker or the offscreen document; this worker does not answer them. */
export const PUSH_MESSAGE_TYPES: readonly string[] = [
  'TICK',
  'SESSION_CHANGE',
  'SESSION_COMPLETE',
  'BLOCKING_STATUS',
]

const BLOCKING_MESSAGE_TYPES: readonly string[] = [
  'GET_BLOCKING_STATUS',
  'SET_BLOCKING_SETTINGS',
  'RESET_BLOCKING_PROGRESS',
  'EVALUATE_BLOCKED_URL',
  'CONTINUE_BLOCKED_URL',
] satisfies BlockingMessage['type'][]

function isBlockingMessage(msg: BgMessage): msg is BlockingMessage {
  return BLOCKING_MESSAGE_TYPES.includes(msg.type)
}

async function handleBlockingMessage(msg: BlockingMessage, sender: chrome.runtime.MessageSender) {
  if (sender.id !== chrome.runtime.id || !sender.url?.startsWith(chrome.runtime.getURL('')))
    throw new Error('Blocking controls require a Focus Flow page')
  if (msg.type === 'SET_BLOCKING_SETTINGS') await blocker.save(msg.settings)
  if (msg.type === 'RESET_BLOCKING_PROGRESS') {
    worker.blockingProgress = { ...worker.blockingProgress, completed: 0 }
    await timer.saveTimerState()
  }
  await blocker.sync()
  if (msg.type === 'CONTINUE_BLOCKED_URL') await blocker.continue(sender, msg.url)
  const blocked =
    msg.type === 'EVALUATE_BLOCKED_URL' ? await blocker.inspect(sender, msg.url) : undefined
  return { ok: true, status: blocker.status, blocked }
}

/** Returns the response to send, or undefined for messages that get none. */
export async function handleMessage(
  msg: BgMessage,
  sender: chrome.runtime.MessageSender,
): Promise<unknown> {
  if (isBlockingMessage(msg)) return handleBlockingMessage(msg, sender)

  switch (msg.type) {
    case 'EXPORT_BACKUP':
    case 'RESTORE_BACKUP':
      if (sender.id !== chrome.runtime.id || !sender.url?.startsWith(chrome.runtime.getURL('')))
        throw new Error('Backup controls require a Focus Flow page')
      return msg.type === 'EXPORT_BACKUP'
        ? { ok: true, backup: await exportBackup() }
        : restoreBackup(msg.backup)

    case 'PARKING_ADD':
    case 'PARKING_EDIT':
    case 'PARKING_DELETE':
    case 'PARKING_PROMOTE':
      try {
        await applyParkingMessage(msg)
        return { ok: true }
      } catch {
        return { ok: false }
      }

    case 'SET_TASKS':
      await activity.setTasks(msg.tasks)
      return {}
    case 'DELEGATE':
      await activity.delegate(msg.taskId, msg.assignee)
      return {}
    case 'END_DELEGATION':
      await activity.endDelegation(msg.taskId, msg.resume)
      return {}
    case 'START_REVIEW':
      // Review time is focus time: from a break it needs an explicit Focus start.
      if (activity.isDelegated(msg.taskId) && (worker.timer.mode === 'work' || msg.startFocus)) {
        if (msg.startFocus) timer.startFocusSession()
        await activity.startReview(msg.taskId)
      }
      return {}
    case 'END_REVIEW':
      await activity.endReview()
      return {}
    case 'SET_PIN':
      await activity.setPin(msg.taskId)
      return {}

    case 'GET_STATE':
      return timer.timerResponse()
    case 'START':
      await timer.startTimer()
      return timer.timerResponse()
    case 'PAUSE':
      await timer.pauseTimer()
      return timer.timerResponse()
    case 'RESET':
      await timer.resetTimer()
      return timer.timerResponse()
    case 'SKIP':
      await timer.skipTimer()
      return timer.timerResponse()
    case 'SET_TIMER':
      await timer.updateTimer(msg.payload)
      return timer.timerResponse()

    case 'GET_HEALTHY_BREAK_SETTINGS':
      return { settings: getHealthyBreakSettings() }
    case 'SET_HEALTHY_BREAK_SETTINGS':
      return { settings: await updateHealthyBreakSettings(msg.payload) }
    case 'PLAY_BREAK_SOUND':
      // Played by the offscreen document.
      return {}

    case 'GET_WINDOW_ID':
      return { windowId: getDetachedWindowId() }
    case 'OPEN_WINDOW':
      return { windowId: await openDetachedWindow() }
    case 'OPEN_BACKUP_WINDOW':
      return { windowId: await openBackupWindow() }

    case 'CLEAR_ACTIVITY_HISTORY':
      await activity.clearActivityHistory()
      return {}
    case 'DELETE_WORK_SESSION':
      await activity.deleteWorkSession(msg.id)
      return {}
    case 'UPDATE_WORK_SESSION':
      await activity.updateWorkSession(msg.session)
      return {}
    case 'DELETE_DELEGATION_SESSION':
      await activity.deleteDelegationSession(msg.id)
      return {}
    case 'UPDATE_DELEGATION_SESSION':
      await activity.updateDelegationSession(msg.session)
      return {}
  }
}
