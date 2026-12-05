import { expect, it } from 'vitest'
import { removeTrackingParameters } from './tracking'

it('removes UTM parameters and known click IDs including duplicates', () => {
  expect(
    removeTrackingParameters('https://example.com/?utm_source=x&gclid=a&x=1&gclid=b&utm_custom=y'),
  ).toBe('https://example.com/?x=1')
})

it('preserves the bytes, order, duplicates, and fragment of other parameters', () => {
  expect(
    removeTrackingParameters(
      'https://EXAMPLE.com/a%20b?x=%2f&utm_source=x&x=a+b&ref=docs#utm_source=keep',
    ),
  ).toBe('https://EXAMPLE.com/a%20b?x=%2f&x=a+b&ref=docs#utm_source=keep')
})

it('removes the question mark when all parameters were tracking', () => {
  expect(removeTrackingParameters('https://example.com/?fbclid=x&utm_medium=y#part')).toBe(
    'https://example.com/#part',
  )
})

it.each([
  'https://example.com/a',
  'https://example.com/?',
  'https://example.com/?id=1&ref=2&x=%2F',
  'https://example.com/#part?utm_source=keep',
  'https://example.com/?bad%=keep',
])('returns unchanged URLs without known tracking: %s', (url) => {
  expect(removeTrackingParameters(url)).toBe(url)
})

it('matches encoded names and ignores case', () => {
  expect(removeTrackingParameters('https://example.com/?%75tm_Source=x&FBCLID=y&keep=z')).toBe(
    'https://example.com/?keep=z',
  )
})

it.each(['dclid', 'gbraid', 'wbraid', 'msclkid', 'ttclid', 'twclid', 'yclid', 'mc_cid', 'mc_eid'])(
  'removes known tracking ID %s',
  (name) => {
    expect(removeTrackingParameters(`https://example.com/?${name}=x`)).toBe('https://example.com/')
  },
)
