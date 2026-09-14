// src/lib/focusUi.test.ts
import { describe, it, expect } from 'vitest'
import { isFocusSessionActive, shouldMinimizeFocusUI } from './focusUi'

describe('isFocusSessionActive', () => {
  it('is true when running in work mode', () => {
    expect(isFocusSessionActive({ running: true, mode: 'work' })).toBe(true)
  })

  it('is false when not running', () => {
    expect(isFocusSessionActive({ running: false, mode: 'work' })).toBe(false)
  })

  it('is false during a break, even if running', () => {
    expect(isFocusSessionActive({ running: true, mode: 'short_break' })).toBe(false)
    expect(isFocusSessionActive({ running: true, mode: 'long_break' })).toBe(false)
  })
})

describe('shouldMinimizeFocusUI', () => {
  it('is false when the setting is off, regardless of session state', () => {
    expect(shouldMinimizeFocusUI(false, { running: true, mode: 'work' })).toBe(false)
  })

  it('is true when the setting is on and a focus session is running', () => {
    expect(shouldMinimizeFocusUI(true, { running: true, mode: 'work' })).toBe(true)
  })

  it('is false when the setting is on but no timer is running', () => {
    expect(shouldMinimizeFocusUI(true, { running: false, mode: 'work' })).toBe(false)
  })

  it('is false when the setting is on but in a break state', () => {
    expect(shouldMinimizeFocusUI(true, { running: true, mode: 'short_break' })).toBe(false)
    expect(shouldMinimizeFocusUI(true, { running: true, mode: 'long_break' })).toBe(false)
  })
})
