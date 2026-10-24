import { parseBlockingSettings } from './blocking'
import type { BlockingMode, BlockingSettings } from './blocking'

export type SaveScope = BlockingMode | 'enabled' | 'bypassMinutes'

/** Apply one section's draft while preserving the other saved settings. */
export function blockingSettingsForSave(
  saved: BlockingSettings,
  draft: BlockingSettings,
  scope: SaveScope,
): BlockingSettings {
  return parseBlockingSettings({ ...saved, [scope]: draft[scope] })
}
