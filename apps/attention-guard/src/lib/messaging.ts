import type { Message, Response, Status } from './model'

export async function send(message: Message): Promise<Extract<Response, { ok: true }>> {
  const response = (await chrome.runtime.sendMessage(message)) as Response | undefined
  if (!response)
    throw new Error('Attention Guard did not respond. Reload the extension and try again.')
  if (!response.ok) throw new Error(response.error)
  return response
}

export function listenForStatus(listener: (status: Status) => void): () => void {
  const handler = (message: { type?: string; status?: Status }) => {
    if (message.type === 'STATUS_CHANGED' && message.status) listener(message.status)
  }
  chrome.runtime.onMessage.addListener(handler)
  return () => chrome.runtime.onMessage.removeListener(handler)
}
