/**
 * Minimal typed wrapper around chrome.tabs.sendMessage.
 * Use this when you need to send a typed message from the popup to a content
 * script and want the response typed as well.
 */

export interface ExtensionMessage {
  type: string
}

export async function sendToTab<TMsg extends ExtensionMessage, TResponse = unknown>(
  tabId: number,
  message: TMsg,
): Promise<TResponse> {
  return chrome.tabs.sendMessage<TMsg, TResponse>(tabId, message)
}
