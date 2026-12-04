import type { ComponentType } from 'react'
import { CleanUrlTool } from '../tools/clean-url/CleanUrlTool'
import { CopyPageTool } from '../tools/copy-page/CopyPageTool'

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

export type Tool = {
  id: string
  group: ToolGroup
  label: string
  description: string
  View: ComponentType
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
]
