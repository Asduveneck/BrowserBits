// src/hooks/useTimer.ts
import { useState, useEffect, useCallback } from 'react'
import type { TimerState, BgMessage } from '../types'

const DEFAULT: TimerState = {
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

function send(msg: BgMessage): Promise<{ state: TimerState }> {
  return chrome.runtime.sendMessage(msg)
}

function playBeep() {
  try {
    const ctx = new AudioContext()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.type = 'sine'
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.4, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6)
    osc.start()
    osc.stop(ctx.currentTime + 0.6)
  } catch {
    // AudioContext unavailable (e.g., during tests) — ignore
  }
}

export function useTimer() {
  const [state, setState] = useState<TimerState>(DEFAULT)

  // Pull initial state from background
  useEffect(() => {
    send({ type: 'GET_STATE' }).then((r) => setState(r.state))
  }, [])

  // Listen for ticks / session changes pushed from background
  useEffect(() => {
    const handler = (msg: { type: string; state?: TimerState; completedMode?: string }) => {
      if (msg.type === 'TICK' || msg.type === 'SESSION_CHANGE') {
        if (msg.state) setState(msg.state)
      } else if (msg.type === 'SESSION_COMPLETE') {
        if (msg.state) {
          setState(msg.state)
          if (msg.completedMode === 'work' && msg.state.notificationSetting === 'sound') {
            playBeep()
          }
        }
      }
    }
    chrome.runtime.onMessage.addListener(handler)
    return () => chrome.runtime.onMessage.removeListener(handler)
  }, [])

  const start = useCallback(async () => {
    const r = await send({ type: 'START' })
    setState(r.state)
  }, [])

  const pause = useCallback(async () => {
    const r = await send({ type: 'PAUSE' })
    setState(r.state)
  }, [])

  const reset = useCallback(async () => {
    const r = await send({ type: 'RESET' })
    setState(r.state)
  }, [])

  const skip = useCallback(async () => {
    const r = await send({ type: 'SKIP' })
    setState(r.state)
  }, [])

  const setTimer = useCallback(async (payload: Partial<TimerState>) => {
    const r = await send({ type: 'SET_TIMER', payload })
    setState(r.state)
  }, [])

  return { state, start, pause, reset, skip, setTimer }
}
