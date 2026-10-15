// Declarations missing from @types/chrome 0.0.268, including Firefox-only APIs.

declare namespace chrome.declarativeNetRequest {
  /** Chrome 120+, Firefox 128+. Replaces MAX_NUMBER_OF_DYNAMIC_AND_SESSION_RULES. */
  export const MAX_NUMBER_OF_DYNAMIC_RULES: number
  /** Chrome 120+, Firefox 128+. */
  export const MAX_NUMBER_OF_SESSION_RULES: number
}

declare namespace chrome.commands {
  /** Firefox 137+ only: opens the add-on shortcut settings. */
  export const openShortcutSettings: (() => Promise<void>) | undefined
}
