// src/lib/theme.test.ts
import { describe, it, expect } from 'vitest'
import { parseThemePreference } from './theme'

describe('parseThemePreference', () => {
  it('accepts known preferences', () => {
    expect(parseThemePreference('system')).toBe('system')
    expect(parseThemePreference('light')).toBe('light')
    expect(parseThemePreference('dark')).toBe('dark')
  })

  it('defaults to system for missing or unknown values', () => {
    expect(parseThemePreference(undefined)).toBe('system')
    expect(parseThemePreference(null)).toBe('system')
    expect(parseThemePreference('sepia')).toBe('system')
  })
})
