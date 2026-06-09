import { getMessageEvents } from '../../composables/infra/message-events'

export interface DiffItem {
  id: string
  batchId: string
  path: string
  source?: 'diff-tool' | 'write-preview'
  approvalId?: string
  writeStatus?: string
  replacements: number
  bytesBefore: number
  bytesAfter: number
  diff: string
  oldText: string
  newText: string
  replaceAll: boolean
  edits?: Array<{
    oldText: string
    newText: string
    replaceAll?: boolean
  }>
}

export type DiffOperationType = 'create' | 'modify' | 'delete' | 'inspect'
export type DiffRiskLevel = 'low' | 'high'
export type DiffWorkbenchStatus = 'pending' | 'applying' | 'applied' | 'failed'

export interface DiffRiskInfo {
  level: DiffRiskLevel
  reasons: string[]
}

export interface DiffWorkbenchSummary {
  totalFiles: number
  createCount: number
  modifyCount: number
  deleteCount: number
  inspectCount: number
  pendingCount: number
  appliedCount: number
  failedCount: number
  highRiskCount: number
}

export interface DiffVerificationSuggestion {
  id: string
  label: string
  command: string
  reason: string
}

export const parseMaybeJson = (value: unknown): any => {
  if (!value || typeof value !== 'string') return null
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

export const readCallArguments = (call: any): Record<string, any> => {
  const rawArgs = call?.arguments ?? call?.args ?? call?.function?.arguments ?? {}
  if (typeof rawArgs === 'string') return parseMaybeJson(rawArgs) || {}
  return rawArgs && typeof rawArgs === 'object' ? rawArgs : {}
}

export const isDiffTool = (name: unknown) => {
  const value = String(name || '')
  return value === 'file_preview'
}

export const isPreviewableWriteTool = (name: unknown) => {
  const value = String(name || '')
  return value === 'write_file' || value === 'edit_file' || value === 'multi_edit'
}

export const hashText = (value: string) => {
  let hash = 0
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0
  }
  return hash.toString(36)
}

export const createDiffItemId = (
  message: any,
  call: any,
  itemIndex: number,
  path: string,
  diff: string
) => {
  const messageId = String(message?.id || message?._id || 'message')
  const callId = String(call?.id || call?.callId || itemIndex)
  return `${messageId}:${callId}:${path}:${hashText(diff)}`
}

const createDiffSemanticKey = (item: Pick<DiffItem, 'path' | 'diff'>) =>
  `${normalizeDiffPath(item.path)}:${hashText(String(item.diff || ''))}`

const mergeDiffItem = (primary: DiffItem, secondary: DiffItem): DiffItem => ({
  ...secondary,
  ...primary,
  approvalId: primary.approvalId || secondary.approvalId,
  writeStatus: primary.writeStatus || secondary.writeStatus,
  oldText: primary.oldText || secondary.oldText,
  newText: primary.newText || secondary.newText,
  edits: primary.edits?.length ? primary.edits : secondary.edits,
  replaceAll: primary.replaceAll || secondary.replaceAll
})

const preferDiffItem = (current: DiffItem, next: DiffItem): DiffItem => {
  if (current.source === next.source) {
    const currentWriteWeight = current.writeStatus ? 1 : 0
    const nextWriteWeight = next.writeStatus ? 1 : 0
    return nextWriteWeight >= currentWriteWeight
      ? mergeDiffItem(next, current)
      : mergeDiffItem(current, next)
  }

  if (next.source === 'write-preview') {
    return mergeDiffItem(next, current)
  }

  return mergeDiffItem(current, next)
}

const dedupeDiffItems = (items: DiffItem[]) => {
  const merged = new Map<string, DiffItem>()
  for (const item of items) {
    const key = createDiffSemanticKey(item)
    const existing = merged.get(key)
    merged.set(key, existing ? preferDiffItem(existing, item) : item)
  }
  return Array.from(merged.values())
}

export const buildDiffItem = (
  message: any,
  call: any,
  result: any,
  args: Record<string, any>,
  itemIndex: number
): DiffItem | null => {
  if (!result?.diff) return null

  const path = String(result.path || args.path || '')
  const diff = String(result.diff || '')
  const edits = Array.isArray(result.edits)
    ? result.edits
    : Array.isArray(args.edits)
      ? args.edits
      : undefined
  return {
    id: createDiffItemId(message, call, itemIndex, path, diff),
    batchId: String(message?.id || message?._id || call.id || call.callId || 'unknown'),
    path,
    source: 'diff-tool',
    replacements: Number(result.replacements) || 0,
    bytesBefore: Number(result.bytesBefore) || 0,
    bytesAfter: Number(result.bytesAfter) || 0,
    diff,
    oldText: String(args.oldText ?? result.oldText ?? ''),
    newText: String(args.newText ?? result.newText ?? ''),
    replaceAll: args.replaceAll === true || result.replaceAll === true,
    edits: edits?.map((item: any) => ({
      oldText: String(item?.oldText ?? ''),
      newText: String(item?.newText ?? ''),
      replaceAll: item?.replaceAll === true
    }))
  }
}

export const buildPreviewDiffItem = (
  message: any,
  call: any,
  previewChange: any,
  args: Record<string, any>,
  itemIndex: number
): DiffItem | null => {
  if (!previewChange?.diff) return null

  const path = String(previewChange.path || args.path || '')
  const diff = String(previewChange.diff || '')
  const edits = Array.isArray(previewChange.edits)
    ? previewChange.edits
    : Array.isArray(args.edits)
      ? args.edits
      : undefined

  return {
    id: createDiffItemId(message, call, itemIndex, path, diff),
    batchId: String(message?.id || message?._id || call.id || call.callId || 'unknown'),
    path,
    source: 'write-preview',
    approvalId: call.approvalId,
    writeStatus: call.status,
    replacements: Number(previewChange.replacements) || 0,
    bytesBefore: Number(previewChange.bytesBefore) || 0,
    bytesAfter: Number(previewChange.bytesAfter) || 0,
    diff,
    oldText: String(args.oldText ?? ''),
    newText: String(args.newText ?? ''),
    replaceAll: args.replaceAll === true,
    edits: edits?.map((item: any) => ({
      oldText: String(item?.oldText ?? ''),
      newText: String(item?.newText ?? ''),
      replaceAll: item?.replaceAll === true
    }))
  }
}

export const collectDiffItems = (message: any): DiffItem[] => {
  const items: DiffItem[] = []
  for (const event of getMessageEvents(message)) {
    const calls =
      event?.type === 'tool_group'
        ? event.calls || []
        : event?.type === 'tool_preview'
          ? [event.call]
          : []
    for (const call of calls) {
      const args = readCallArguments(call)
      if (isDiffTool(call.name)) {
        const result = typeof call.result === 'string' ? parseMaybeJson(call.result) : call.result
        const item = buildDiffItem(message, call, result, args, items.length)
        if (item) items.push(item)
      }
      if (isPreviewableWriteTool(call.name) && call.previewChange) {
        const item = buildPreviewDiffItem(message, call, call.previewChange, args, items.length)
        if (item && !items.some((existing) => existing.id === item.id)) {
          items.push(item)
        }
      }
    }
  }

  const events = Array.isArray(message?.agentEvents)
    ? message.agentEvents
    : Array.isArray(message?.runTrace?.events)
      ? message.runTrace.events
      : []
  const callsById = new Map<string, any>()

  for (const event of events) {
    const data = event?.data || {}
    if (event?.type === 'tool.call' && isDiffTool(data.name)) {
      callsById.set(String(data.callId || data.id || ''), {
        id: data.callId || data.id,
        name: data.name,
        arguments: data.args || data.arguments || {}
      })
    }
    if (event?.type === 'tool.call' && isPreviewableWriteTool(data.name)) {
      callsById.set(String(data.callId || data.id || ''), {
        id: data.callId || data.id,
        name: data.name,
        arguments: data.args || data.arguments || {}
      })
    }
  }

  for (const event of events) {
    const data = event?.data || {}
    if (event?.type !== 'tool.result' || !isDiffTool(data.name)) continue
    const callId = String(data.callId || data.id || '')
    const call = callsById.get(callId) || {
      id: callId,
      name: data.name,
      arguments: data.args || data.arguments || {}
    }
    const result = typeof data.result === 'string' ? parseMaybeJson(data.result) : data.result
    const args = readCallArguments(call)
    const item = buildDiffItem(message, call, result, args, items.length)
    if (item && !items.some((existing) => existing.id === item.id)) {
      items.push(item)
    }
  }

  for (const event of events) {
    const data = event?.data || {}
    if (event?.type !== 'tool.approval.required' || !isPreviewableWriteTool(data.name)) continue
    const callId = String(data.callId || data.id || '')
    const call = callsById.get(callId) || {
      id: callId,
      name: data.name,
      arguments: data.args || data.arguments || {}
    }
    const args = readCallArguments(call)
    const item = buildPreviewDiffItem(message, call, data.previewChange, args, items.length)
    if (item && !items.some((existing) => existing.id === item.id)) {
      items.push(item)
    }
  }

  return dedupeDiffItems(items)
}

export const normalizeDiffPath = (path: string) => path.replace(/\\/g, '/').replace(/^\.?\//, '')

const getPathName = (path: string) => {
  const normalized = normalizeDiffPath(path)
  return normalized.split('/').pop()?.toLowerCase() || ''
}

const hasAddedLines = (diff: string) =>
  diff.split('\n').some((line) => line.startsWith('+') && !line.startsWith('+++'))

const hasRemovedLines = (diff: string) =>
  diff.split('\n').some((line) => line.startsWith('-') && !line.startsWith('---'))

export const inferDiffOperationType = (item: Pick<DiffItem, 'diff' | 'bytesBefore' | 'bytesAfter'>): DiffOperationType => {
  const diff = item.diff || ''
  if (!diff || (!hasAddedLines(diff) && !hasRemovedLines(diff))) return 'inspect'
  if (diff.includes('--- /dev/null') || (item.bytesBefore === 0 && item.bytesAfter > 0)) return 'create'
  if (diff.includes('+++ /dev/null') || (item.bytesBefore > 0 && item.bytesAfter === 0)) return 'delete'
  return 'modify'
}

export const detectDiffRisk = (path: string): DiffRiskInfo => {
  const normalized = normalizeDiffPath(path).toLowerCase()
  const name = getPathName(path)
  const reasons: string[] = []

  if (name === '.env' || name.startsWith('.env.')) reasons.push('环境变量文件')
  if (name === 'package.json') reasons.push('依赖清单')
  if (
    name === 'package-lock.json' ||
    name === 'pnpm-lock.yaml' ||
    name === 'yarn.lock' ||
    name === 'bun.lockb' ||
    name === 'npm-shrinkwrap.json' ||
    name.endsWith('.lock')
  ) {
    reasons.push('锁文件')
  }
  if (
    name.includes('config') ||
    name === 'tsconfig.json' ||
    name.startsWith('tsconfig.') ||
    name.endsWith('.conf') ||
    name.endsWith('.config.ts') ||
    name.endsWith('.config.js') ||
    name.endsWith('.config.mjs') ||
    name.endsWith('.config.cjs')
  ) {
    reasons.push('配置文件')
  }
  if (normalized.startsWith('src/main/')) reasons.push('Electron 主进程')
  if (normalized.startsWith('src/preload/')) reasons.push('Electron preload')

  return {
    level: reasons.length ? 'high' : 'low',
    reasons
  }
}

export const summarizeDiffWorkbench = (
  items: DiffItem[],
  getStatus: (item: DiffItem) => DiffWorkbenchStatus
): DiffWorkbenchSummary => {
  const paths = new Set(items.map((item) => normalizeDiffPath(item.path)))
  const summary: DiffWorkbenchSummary = {
    totalFiles: paths.size,
    createCount: 0,
    modifyCount: 0,
    deleteCount: 0,
    inspectCount: 0,
    pendingCount: 0,
    appliedCount: 0,
    failedCount: 0,
    highRiskCount: 0
  }

  for (const item of items) {
    const operation = inferDiffOperationType(item)
    if (operation === 'create') summary.createCount += 1
    if (operation === 'modify') summary.modifyCount += 1
    if (operation === 'delete') summary.deleteCount += 1
    if (operation === 'inspect') summary.inspectCount += 1

    const status = getStatus(item)
    if (status === 'applied') summary.appliedCount += 1
    else if (status === 'failed') summary.failedCount += 1
    else summary.pendingCount += 1

    if (detectDiffRisk(item.path).level === 'high') summary.highRiskCount += 1
  }

  return summary
}

export const inferVerificationSuggestions = (items: DiffItem[]): DiffVerificationSuggestion[] => {
  const paths = items.map((item) => normalizeDiffPath(item.path))
  const suggestions: DiffVerificationSuggestion[] = []

  if (paths.some((path) => path.startsWith('src/renderer/'))) {
    suggestions.push({
      id: 'typecheck-web',
      label: '渲染进程类型检查',
      command: 'pnpm run typecheck:web',
      reason: '涉及前端渲染进程代码'
    })
  }

  if (paths.some((path) => path.startsWith('src/main/') || path.startsWith('src/preload/'))) {
    suggestions.push({
      id: 'typecheck-node',
      label: '主进程类型检查',
      command: 'pnpm run typecheck:node',
      reason: '涉及 Electron 主进程或 preload'
    })
  }

  const testPath = paths.find(
    (path) =>
      /\.(test|spec)\.[cm]?[jt]sx?$/.test(path) ||
      path.includes('__tests__/') ||
      path.includes('/tests/')
  )
  if (testPath) {
    suggestions.push({
      id: 'targeted-test',
      label: '相关测试',
      command: `pnpm exec vitest run ${testPath}`,
      reason: '涉及测试文件'
    })
  }

  return suggestions
}
