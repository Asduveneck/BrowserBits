import type { ComponentType } from 'react'
import type { CurrentPageState } from '../components/useCurrentPage'
import { BulkUrlsTool } from '../tools/bulk-urls/BulkUrlsTool'
import { CleanUrlTool } from '../tools/clean-url/CleanUrlTool'
import { CopyPageTool } from '../tools/copy-page/CopyPageTool'
import { EncodeTool } from '../tools/encode/EncodeTool'
import { JsonTool } from '../tools/json/JsonTool'
import { OpenUrlsTool } from '../tools/open-urls/OpenUrlsTool'
import { TimestampTool } from '../tools/timestamp/TimestampTool'

// Palette group order. The panel shows a tab only for groups with a tool.
export const toolGroups = [
  'Capture',
  'Transform',
  'Navigate',
  'Organize',
  'Transfer',
  'Automate',
] as const

export type ToolGroup = (typeof toolGroups)[number]

// The panel reads the active tab once and hands it to every tool, so mounted
// tools share one set of tab listeners. Tools that do not need it ignore it.
export type ToolProps = { current: CurrentPageState }

export type Tool = {
  id: string
  group: ToolGroup
  label: string
  description: string
  View: ComponentType<ToolProps>
}

// The side panel's tools, in display order within each group. Hand-written on
// purpose: add one entry per shipped tool; no registry or discovery.
export const tools: Tool[] = [
  {
    id: 'copy-page',
    group: 'Capture',
    label: 'Copy page link',
    description: 'A useful link, in the format you need.',
    View: CopyPageTool,
  },
  {
    id: 'clean-url',
    group: 'Transform',
    label: 'Clean URL',
    description: 'Leave known tracking parameters behind.',
    View: CleanUrlTool,
  },
  {
    id: 'json',
    group: 'Transform',
    label: 'JSON formatter',
    description: 'Format, minify, or validate JSON without changing its values.',
    View: JsonTool,
  },
  {
    id: 'timestamp',
    group: 'Transform',
    label: 'Timestamp converter',
    description: 'Convert Unix timestamps and ISO dates between formats.',
    View: TimestampTool,
  },
  {
    id: 'encode',
    group: 'Transform',
    label: 'Encode / decode',
    description: 'URL-encode or Base64-encode text, and decode it back.',
    View: EncodeTool,
  },
  {
    id: 'bulk-urls',
    group: 'Transform',
    label: 'Bulk URLs',
    description: 'Clean up and deduplicate a list of links.',
    View: BulkUrlsTool,
  },
  {
    id: 'open-urls',
    group: 'Navigate',
    label: 'Open multiple URLs',
    description: 'Open a list of links as tabs in a new window.',
    View: OpenUrlsTool,
  },
]
