// Declarations missing from @types/chrome 0.0.268.

declare namespace chrome.declarativeNetRequest {
  /** Chrome 120+, Firefox 128+. Replaces MAX_NUMBER_OF_DYNAMIC_AND_SESSION_RULES. */
  export const MAX_NUMBER_OF_DYNAMIC_RULES: number
}
