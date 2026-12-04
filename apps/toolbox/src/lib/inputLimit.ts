// Every Toolbox input tool rejects longer input instead of freezing the panel.
export const MAX_INPUT_LENGTH = 1_000_000

// Returns the rejection message for input over the cap, or '' when it fits.
// Length counts UTF-16 code units, as `String.length` and `maxlength` do.
export function inputLengthError(value: string): string {
  if (value.length <= MAX_INPUT_LENGTH) return ''
  return `Input is too long (${value.length.toLocaleString('en-US')} characters). The limit is ${MAX_INPUT_LENGTH.toLocaleString('en-US')}; your previous input was kept.`
}
