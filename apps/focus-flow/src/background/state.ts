import type { TimerState } from '../types'
import { readProgress } from '../lib/blocking'
import type { BlockingProgress } from '../lib/blocking'
import { BlockingController } from './blocking'
import { DEFAULT_TIMER_STATE } from './timer-logic'
import type { TimerAnchor } from './timer-logic'

interface WorkerState {
  timer: TimerState
  /** Wall-clock reference for the running countdown; null while paused. */
  anchor: TimerAnchor | null
  /** Last time the worker confirmed the timer was running. */
  lastTickAt: number
  blockingProgress: BlockingProgress
}

/**
 * Timer and progress state shared by the worker modules. Chrome can stop the
 * worker at any time, so it is restored from storage on load and changed only
 * from inside the background event queue.
 */
export const worker: WorkerState = {
  timer: { ...DEFAULT_TIMER_STATE },
  anchor: null,
  lastTickAt: Date.now(),
  blockingProgress: readProgress(undefined, Date.now()),
}

export const blocker = new BlockingController(() => ({
  timer: worker.timer,
  progress: worker.blockingProgress,
}))
