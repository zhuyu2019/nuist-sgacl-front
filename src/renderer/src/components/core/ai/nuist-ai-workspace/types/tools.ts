import type { ToolCallEventItem } from '../composables/infra/message-events'
import type { TaskAutoSelectionPanel } from '../composables/infra/task-auto-selection'

export type ToolCallItem = ToolCallEventItem

export interface ToolRenderHelpers {
  resolveToolIcon: (tool?: ToolCallItem | string) => string
  getToolSummary: (tool: ToolCallItem) => string
  getToolMeta: (tool: ToolCallItem) => string
  isToolSettled: (tool: ToolCallItem) => boolean
  isToolRunning: (tool: ToolCallItem) => boolean
  getToolStatusClass: (tool: ToolCallItem) => string
  getToolStatusIcon: (tool: ToolCallItem) => string
  getToolStatusText: (tool: ToolCallItem) => string
  useCompactToolStatus: (tool: ToolCallItem) => boolean
  canExpandTool: (tool: ToolCallItem) => boolean
  isQuietTool: (tool: ToolCallItem) => boolean
  isTerminalToolCall: (tool: ToolCallItem) => boolean
  isTaskToolCall: (tool: ToolCallItem) => boolean
  shouldShowNestedPanel: (tool: ToolCallItem) => boolean
  getNestedToolCalls: (tool: ToolCallItem) => ToolCallItem[]
  getNestedPanelTitle: (tool: ToolCallItem) => string
  getTaskAgentMeta: (tool: ToolCallItem) => string
  getTaskAgentResult: (tool: ToolCallItem) => string
  getTaskAutoSelectionPanel: (tool: ToolCallItem) => TaskAutoSelectionPanel | null
  getToolAbsolutePath: (tool: ToolCallItem) => string
  getToolTargetPath: (tool: ToolCallItem) => string
  getReadableContent: (tool: ToolCallItem) => string
  getToolPreviewChange: (tool: ToolCallItem) => Record<string, any> | null
  getToolPreviewDiffLines: (tool: ToolCallItem) => string[]
  getDiffLineClass: (line: string) => string
  getToolPreviewMeta: (tool: ToolCallItem) => string
  getTerminalCommand: (tool: ToolCallItem) => string
  getTerminalCommandPreview: (tool: ToolCallItem) => string
  getTerminalExitCode: (tool: ToolCallItem) => number | null
  getTerminalOutput: (tool: ToolCallItem) => string
  getTerminalStderr: (tool: ToolCallItem) => string
  getTerminalWorkdir: (tool: ToolCallItem) => string
  hasTerminalResult: (tool: ToolCallItem) => boolean
  isTerminalPending: (tool: ToolCallItem) => boolean
  getMarkdownContent: (content: string, citations?: any[]) => string
}
