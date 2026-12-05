import { expect, it } from 'vitest'
import { MAX_INPUT_LENGTH, inputLengthError } from './inputLimit'

it('accepts input up to the cap', () => {
  expect(inputLengthError('')).toBe('')
  expect(inputLengthError('x'.repeat(MAX_INPUT_LENGTH))).toBe('')
})

it('rejects input over the cap with both lengths in the message', () => {
  expect(inputLengthError('x'.repeat(MAX_INPUT_LENGTH + 1))).toBe(
    'Input is too long (1,000,001 characters). The limit is 1,000,000; your previous input was kept.',
  )
})
