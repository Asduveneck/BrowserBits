export type EncodeResult = { ok: true; output: string } | { ok: false; message: string }

const CHUNK = 0x8000

export function encodeUrlComponent(input: string): EncodeResult {
  try {
    return { ok: true, output: encodeURIComponent(input) }
  } catch {
    // Lone surrogates make encodeURIComponent throw a URIError.
    return { ok: false, message: 'Input contains an unpaired surrogate and cannot be encoded.' }
  }
}

export function decodeUrlComponent(input: string): EncodeResult {
  try {
    return { ok: true, output: decodeURIComponent(input) }
  } catch {
    return {
      ok: false,
      message: 'Malformed percent sequence: use % followed by two hex digits, and valid UTF-8.',
    }
  }
}

export function encodeBase64(input: string, urlSafe: boolean): EncodeResult {
  const bytes = new TextEncoder().encode(input)
  // Build the binary string in chunks: spreading a large array overflows the call stack.
  let binary = ''
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK) as unknown as number[])
  }
  let output = btoa(binary)
  if (urlSafe) output = output.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return { ok: true, output }
}

export function decodeBase64(input: string): EncodeResult {
  const compact = input.replace(/\s+/g, '')
  const body = compact.replace(/={1,2}$/, '')
  const invalid = body.match(/[^A-Za-z0-9+/\-_]/)
  if (invalid) {
    return { ok: false, message: `Invalid Base64 character: "${invalid[0]}".` }
  }
  if (body.length % 4 === 1) {
    return { ok: false, message: 'Invalid Base64 length.' }
  }
  const standard = body.replace(/-/g, '+').replace(/_/g, '/')
  const padded = standard + '='.repeat((4 - (standard.length % 4)) % 4)
  let binary: string
  try {
    binary = atob(padded)
  } catch {
    return { ok: false, message: 'Invalid Base64 input.' }
  }
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  try {
    return { ok: true, output: new TextDecoder('utf-8', { fatal: true }).decode(bytes) }
  } catch {
    return { ok: false, message: 'Decoded bytes are not valid UTF-8 text.' }
  }
}
